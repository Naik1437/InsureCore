import {mediaType} from './evidence-format.mjs';

export function evidenceProcessor({getDocument,readObject,markReady}) {
  return async job=>{
    const doc=await getDocument(job.data.id);
    if(!doc||doc.status!=='queued') return {ignored:true};
    const file=await readObject(doc.object_key);
    const bytes=Buffer.from(await file.Body.transformToByteArray());
    if(mediaType(bytes)!==doc.media_type) throw new Error('Evidence format mismatch');
    await markReady(doc.id);
    return {ready:doc.id};
  };
}
