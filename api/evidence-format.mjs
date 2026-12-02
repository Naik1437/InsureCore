export function mediaType(bytes) {
  if(bytes.subarray(0,5).toString()==='%PDF-') return 'application/pdf';
  if(bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))) return 'image/png';
  if(bytes.subarray(0,3).equals(Buffer.from('ffd8ff','hex'))) return 'image/jpeg';
}
