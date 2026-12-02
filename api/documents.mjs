import {Router} from 'express';
import multer from 'multer';
import {randomUUID} from 'node:crypto';
import {pipeline} from 'node:stream/promises';
import {roles} from './auth.mjs';
import {getClaim} from './claims.mjs';
import {id} from './contracts.mjs';
import {pool,audit,transaction,one,Problem,requireRow,requireState} from './db.mjs';
import {saveObject,readObject,mediaType} from './storage.mjs';

export const documents=Router();
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:5*1024*1024,files:1,fields:0}});
documents.post('/claims/:id/documents',roles('policyholder'),async(req,_res,next)=>{
  await getClaim(pool,req);
  next();
},upload.single('evidence'),async(req,res)=>{
  if(!req.file) throw new Problem(422,'Choose an evidence file');
  const type=mediaType(req.file.buffer);
  if(!type) throw new Problem(422,'Use a PDF, PNG or JPEG file');
  const key=randomUUID();
  const filename=req.file.originalname.replace(/[^a-zA-Z0-9._ -]/g,'_').slice(0,120)||'evidence';
  res.status(202).json(await transaction(async db=>{
    const claim=await getClaim(db,req,true);
    requireState(['submitted','review','appealed'].includes(claim.status),'This claim cannot accept evidence');
    await saveObject(key,req.file.buffer,type);
    const item=await one(db,`INSERT INTO documents(id,claim_id,object_key,name,media_type)
      VALUES($1,$2,$1::uuid::text,$3,$4) RETURNING id,name,status`,[key,claim.id,filename,type]);
    await audit(db,req,'document.uploaded',key);
    return item;
  }));
});
documents.get('/claims/:id/documents/:document',roles('policyholder','claims','admin'),async(req,res)=>{
  const claim=await getClaim(pool,req);
  const file=requireRow(await one(pool,"SELECT * FROM documents WHERE id=$1 AND claim_id=$2 AND status='ready'",
    [id.parse(req.params.document),claim.id]));
  const object=await readObject(file.object_key);
  await audit(pool,req,'document.downloaded',file.id);
  res.set('Content-Type','application/octet-stream').set('Cache-Control','no-store').attachment(file.name);
  res.set('Content-Type','application/octet-stream');
  await pipeline(object.Body,res);
});
documents.post('/claims/:id/documents/:document/retry',roles('admin'),async(req,res)=>{
  const claim=await getClaim(pool,req);
  const key=id.parse(req.params.document);
  res.json(await transaction(async db=>{
    const doc=await one(db,"UPDATE documents SET status='queued' WHERE id=$1 AND claim_id=$2 AND status='failed' RETURNING id,status",
      [key,claim.id]);
    requireState(doc,'Only failed evidence can be retried');
    await audit(db,req,'document.retry',key);
    return doc;
  }));
});
