import {S3Client, PutObjectCommand, GetObjectCommand, HeadBucketCommand, CreateBucketCommand} from '@aws-sdk/client-s3';
import {Queue} from 'bullmq';
export const bucket=process.env.S3_BUCKET||'insurecore-evidence';
export const storage=new S3Client({endpoint:process.env.S3_ENDPOINT,region:process.env.S3_REGION||'us-east-1',forcePathStyle:true,
  credentials:{accessKeyId:process.env.S3_ACCESS_KEY,secretAccessKey:process.env.S3_SECRET_KEY},
  requestHandler:{requestTimeout:5000,connectionTimeout:3000}});
export const redis={host:process.env.REDIS_HOST||'redis',port:6379,maxRetriesPerRequest:1};
export const queueName='insurecore-evidence';
export const queue=new Queue(queueName,{connection:redis});
queue.on('error',()=>{});
export async function ensureBucket() {
  try { await storage.send(new HeadBucketCommand({Bucket:bucket})); }
  catch(error) {
    if(error.$metadata?.httpStatusCode!==404) throw error;
    await storage.send(new CreateBucketCommand({Bucket:bucket}));
  }
}
export function saveObject(key,body,type) {
  return storage.send(new PutObjectCommand({Bucket:bucket,Key:key,Body:body,ContentType:type}));
}
export function readObject(key) {
  return storage.send(new GetObjectCommand({Bucket:bucket,Key:key}));
}
export {mediaType} from './evidence-format.mjs';
