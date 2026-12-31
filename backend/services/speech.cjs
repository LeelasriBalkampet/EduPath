// Server-only Gemini key. Read-aloud sends only the answer explicitly selected by the learner.
function waveBytes(audio) {
 const bytes=Buffer.from(audio?.data||'','base64');
 if(bytes.length>32_000_000||bytes.length===0)throw Error('No usable speech audio returned.');
 if(bytes.length>=44&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WAVE')return bytes;
 // Some compatible preview responses contain 24kHz, mono, 16-bit PCM instead of a WAV header.
 const mime=String(audio?.mime_type||audio?.mimeType||'').toLowerCase();
 if(!mime.startsWith('audio/l16')&&!mime.startsWith('audio/pcm'))throw Error('Unexpected speech audio format.');
 if(bytes.length%2)throw Error('Invalid PCM length.');
 const sampleRate=Number(mime.match(/rate=(\d+)/)?.[1]||24000);
 if(sampleRate<8000||sampleRate>48000)throw Error('Unsupported PCM sample rate.');
 const h=Buffer.alloc(44);h.write('RIFF');h.writeUInt32LE(36+bytes.length,4);h.write('WAVE',8);h.write('fmt ',12);h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(1,22);h.writeUInt32LE(sampleRate,24);h.writeUInt32LE(sampleRate*2,28);h.writeUInt16LE(2,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(bytes.length,40);
 return Buffer.concat([h,bytes]);
}
async function generateSpeech(text, fetchImpl=fetch, language='en') {
 const apiKey=process.env.GEMINI_API_KEY;
 if(!apiKey)throw Object.assign(Error('Online voice requires GEMINI_API_KEY in backend/.env. You can still use an installed browser voice.'),{status:503});
 const models=[...new Set([process.env.GEMINI_TTS_MODEL,'gemini-3.8-flash-lite-tts','gemini-3.8-flash-tts'].filter(Boolean))];
 const lang={en:'English',hi:'Hindi',te:'Telugu'}[language]||'English';
 for(let i=0;i<models.length;i++){
  const model=models[i];
  let response;
  try{
   response=await fetchImpl('https://generativelanguage.googleapis.com/v1beta/interactions',{
    method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':apiKey},signal:AbortSignal.timeout(50000),
    body:JSON.stringify({model,input:[{type:'user_input',content:[{type:'text',text,annotations:[{type:'speech_metadata',style:'Clear natural '+lang+' educational narration, steady pace.'}]}]}],response_format:{type:'audio'},generation_config:{speech_config:[{voice:'Kore'}]},store:false})
   });
  }catch{throw Object.assign(Error('Online voice request timed out or could not reach Gemini. Try again.'),{status:502});}
  if(!response.ok){
   if((response.status===400||response.status===404)&&i<models.length-1)continue;
   if(response.status===429)throw Object.assign(Error('Gemini speech quota reached. Try later or use a browser voice.'),{status:429});
   if(response.status===401||response.status===403)throw Object.assign(Error('Gemini denied speech access. Check your existing key and TTS model availability.'),{status:502});
   throw Object.assign(Error('Online speech is unavailable for this Gemini configuration. Check TTS model access.'),{status:502});
  }
  const data=await response.json();
  const audio=(data.steps||[]).filter(s=>s.type==='model_output').flatMap(s=>s.content||[]).filter(c=>c.type==='audio').at(-1)||data.output_audio;
  const bytes=waveBytes(audio);
  return {audioBase64:bytes.toString('base64'),mimeType:'audio/wav'};
 }
 throw Object.assign(Error('Online speech model not available.'),{status:502});
}
module.exports={generateSpeech,waveBytes};
