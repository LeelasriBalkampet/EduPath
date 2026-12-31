const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const express = require('express');
const { CHAT_RETENTION_SECONDS, MAX_CHAT_MESSAGES, cutoff, recentMessages, appendChatTurn, pruneExpiredChat } = require('../services/chatRetention.cjs');
const realModel = require('../models/ChatHistory.cjs');
const userId = new mongoose.Types.ObjectId(), otherId = new mongoose.Types.ObjectId();
const fixed = new Date('2026-12-31T10:00:00Z');
const message = (content, at, role = 'user') => ({ role, content, language: 'en', timestamp: at });

test('rolling expiration is based on each message, not latest chat activity', () => {
    const old = message('expired', new Date(+fixed - 86400001));
    const boundary = message('boundary', cutoff(fixed));
    const recent = message('recent', new Date(+fixed - 86399999));
    assert.equal(CHAT_RETENTION_SECONDS, 86400);
    assert.deepEqual(recentMessages([old, boundary, recent, { content: 'missing timestamp' }], fixed), [recent]);
    const many = Array.from({ length: 110 }, (_, i) => message(String(i), fixed));
    assert.equal(recentMessages(many, fixed).length, MAX_CHAT_MESSAGES);
    assert.equal(recentMessages(many, fixed)[0].content, '10');
    const ttl = realModel.schema.indexes().find(([, options]) => options.name === 'chat_history_expire_after_24h');
    assert.deepEqual(ttl[0], { updatedAt: 1 });
    assert.equal(ttl[1].expireAfterSeconds, 86400);
});

test('atomic append drops expired entries, caps history and handles an upsert race', async () => {
    const pair = [message('$literal user input', fixed), message('answer', fixed, 'assistant')];
    let calls = 0;
    const model = { updateOne: async (filter, pipeline, opts) => {
        calls++;
        assert.deepEqual(filter, { userId });
        assert.equal(opts.updatePipeline, true);
        assert.equal(opts.timestamps, false);
        assert.equal(opts.upsert, true);
        const set = pipeline[0].$set, [combined, limit] = set.messages.$slice;
        assert.equal(limit, -100);
        assert.deepEqual(combined.$concatArrays[0].$filter.cond.$and[1], { $gt: ['$$message.timestamp', cutoff(fixed)] });
        assert.deepEqual(combined.$concatArrays[1], { $literal: pair });
        assert.equal(set.updatedAt, fixed);
        if (calls === 1) throw Object.assign(new Error('duplicate'), { code: 11000 });
        return { modifiedCount: 1 };
    }};
    await appendChatTurn(model, userId, pair, fixed);
    assert.equal(calls, 2);
});

test('cleanup removes old messages without renewing the idle expiry date', async () => {
    const original = realModel.collection.updateMany;
    try {
        realModel.collection.updateMany = async (filter, update, options) => {
            assert.deepEqual(filter, { 'messages.timestamp': { $lte: cutoff(fixed) } });
            assert.deepEqual(update, { $pull: { messages: { timestamp: { $lte: cutoff(fixed) } } } });
            assert.ok(!update.$set?.updatedAt);
            return { modifiedCount: 1 };
        };
        assert.equal((await pruneExpiredChat(realModel, fixed)).modifiedCount, 1);
    } finally {
        realModel.collection.updateMany = original;
    }
});

test('Mongoose sends the append pipeline without corrupting literal question text', async () => {
    const original = realModel.collection.updateOne;
    try {
        realModel.collection.updateOne = async (filter, update, options) => {
            assert.equal(String(filter.userId), String(userId));
            assert.equal(options.upsert, true);
            assert.equal(update[0].$set.messages.$slice[0].$concatArrays[1].$literal[0].content, '$test');
            assert.deepEqual(update[0].$set.updatedAt, fixed);
            return { modifiedCount: 1 };
        };
        assert.equal((await appendChatTurn(realModel, userId, [message('$test', fixed)], fixed)).modifiedCount, 1);
    } finally {
        realModel.collection.updateOne = original;
    }
});

test('chat HTTP hides expired text, excludes it from AI context, and preserves access control', async t => {
    const older = message('old secret', new Date(Date.now() - 90000000));
    const newer = message('recent question', new Date(Date.now() - 60000));
    const stored = { userId, messages: [older, newer], updatedAt: newer.timestamp };
    function mock(path, exports) {
        const key = require.resolve(path);
        require.cache[key] = { id: key, filename: key, loaded: true, exports };
    }
    let contexts = [], writes = 0;
    mock('../models/ChatHistory.cjs', {
        findOne: async filter => String(filter.userId) === String(userId) ? stored : null,
        updateOne: async (filter, pipeline) => {
            assert.equal(String(filter.userId), String(userId));
            const turn = pipeline[0].$set.messages.$slice[0].$concatArrays[1].$literal;
            stored.messages = recentMessages([...stored.messages, ...turn]);
            writes++;
            return { modifiedCount: 1 };
        },
        findOneAndDelete: async () => { stored.messages = []; }
    });
    const auth = (req, res, next) => {
        const who = req.headers.authorization;
        if (!who) return res.sendStatus(401);
        req.user = { _id: who === 'other' ? otherId : userId, role: who === 'admin' ? 'admin' : 'student' };
        next();
    };
    mock('../middleware/auth.cjs', { authenticate: auth, optionalAuth: (req, res, next) => req.headers.authorization ? auth(req, res, next) : next() });
    mock('../services/aiService.cjs', { getChatResponse: async (question, language, history) => { contexts.push(history.map(m => m.content)); return 'Tutor response'; } });
    const app = express();
    app.use(express.json());
    app.use('/chat', require('../routes/chat.cjs'));
    const server = app.listen(0, '127.0.0.1');
    await new Promise(r => server.once('listening', r));
    t.after(() => server.close());
    const root = 'http://127.0.0.1:' + server.address().port + '/chat';
    async function call(path, who, body, method = body ? 'POST' : 'GET') {
        const headers = { 'Content-Type': 'application/json' };
        if (who) headers.Authorization = who;
        const response = await fetch(root + path, { method, headers, body: body && JSON.stringify(body) });
        return { status: response.status, cache: response.headers.get('cache-control'), data: await response.json().catch(() => null) };
    }
    const path = '/history/' + userId;
    const before = await call(path, 'student');
    assert.equal(before.status, 200);
    assert.equal(before.cache, 'no-store');
    assert.deepEqual(before.data.messages.map(m => m.content), ['recent question']);
    assert.equal((await call(path, 'other')).status, 403);
    assert.equal((await call(path, 'admin')).data.messages.length, 1);
    assert.equal((await call(path)).status, 401);
    const result = await call('', 'student', { message: 'Follow up', language: 'en' });
    assert.equal(result.status, 200);
    assert.equal(result.cache, 'no-store');
    assert.ok(result.data.timestamp);
    assert.deepEqual(contexts[0], ['recent question']);
    assert.deepEqual(stored.messages.map(m => m.content), ['recent question', 'Follow up', 'Tutor response']);
    assert.equal(writes, 1);
    assert.equal((await call('', null, { message: 'Anonymous' })).status, 200);
    assert.equal(writes, 1);
    assert.equal((await call(path, 'student', null, 'DELETE')).status, 200);
    assert.equal((await call(path, 'student')).data.messages.length, 0);
});
