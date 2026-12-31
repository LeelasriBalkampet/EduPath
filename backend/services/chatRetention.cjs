// Rolling chat retention. Keep it separate from student progress and quiz data.
const CHAT_RETENTION_SECONDS = 24 * 60 * 60;
const MAX_CHAT_MESSAGES = 100;
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;
const cutoff = (now = Date.now()) => new Date(Number(now) - CHAT_RETENTION_SECONDS * 1000);

function recentMessages(messages = [], now = Date.now()) {
    const oldest = Number(cutoff(now));
    return messages.filter(m => m.timestamp && Number(new Date(m.timestamp)) > oldest).slice(-MAX_CHAT_MESSAGES);
}

// An atomic append filters expired history and caps the number of messages,
// even if another browser tab is sending a message at the same time.
function appendTurnPipeline(messages, now) {
    return [{
        $set: {
            messages: {
                $slice: [
                    {
                        $concatArrays: [
                            {
                                $filter: {
                                    input: { $ifNull: ['$messages', []] },
                                    as: 'message',
                                    cond: { $and: [
                                        { $eq: [{ $type: '$$message.timestamp' }, 'date'] },
                                        { $gt: ['$$message.timestamp', cutoff(now)] }
                                    ] }
                                }
                            },
                            { $literal: messages }
                        ]
                    },
                    -MAX_CHAT_MESSAGES
                ]
            },
            createdAt: { $ifNull: ['$createdAt', now] },
            updatedAt: now
        }
    }];
}

async function appendChatTurn(model, userId, messages, now = new Date()) {
    const filter = { userId };
    const pipeline = appendTurnPipeline(messages, now);
    const options = { upsert: true, updatePipeline: true, timestamps: false };
    try {
        return await model.updateOne(filter, pipeline, options);
    } catch (error) {
        // Concurrent first messages can race on the unique userId index.
        if (error.code !== 11000) throw error;
        return model.updateOne(filter, pipeline, options);
    }
}

async function pruneExpiredChat(model, now = Date.now()) {
    const expired = { $lte: cutoff(now) };
    // Do not refresh updatedAt when removing old messages. The TTL index
    // must still be able to expire an inactive conversation.
    return model.updateMany(
        { 'messages.timestamp': expired },
        { $pull: { messages: { timestamp: expired } } },
        { timestamps: false }
    );
}

let cleanupTimer;
function startChatRetention(model) {
    if (cleanupTimer) return;
    let running = false, indexReady = false;
    const sweep = async () => {
        if (running || model.db.readyState !== 1) return;
        running = true;
        try {
            if (!indexReady) {
                try {
                    await model.collection.createIndex({ updatedAt: 1 }, {
                        name: 'chat_history_expire_after_24h',
                        expireAfterSeconds: CHAT_RETENTION_SECONDS
                    });
                    indexReady = true;
                } catch (error) {
                    console.warn('Chat TTL index unavailable; retrying later:', error.name, error.code || '');
                }
            }
            await pruneExpiredChat(model);
        } catch (error) {
            console.warn('Chat retention cleanup failed; retrying later:', error.name, error.code || '');
        } finally {
            running = false;
        }
    };
    // Clean legacy chats immediately on startup and active histories periodically.
    void sweep();
    cleanupTimer = setInterval(sweep, CLEANUP_INTERVAL_MS);
    cleanupTimer.unref();
}

module.exports = { CHAT_RETENTION_SECONDS, MAX_CHAT_MESSAGES, cutoff, recentMessages, appendTurnPipeline, appendChatTurn, pruneExpiredChat, startChatRetention };
