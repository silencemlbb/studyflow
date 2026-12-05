export type Attachment = {name:string; data:string}
export async function readAttachment(file:File):Promise<Attachment>{
 if(!/\.(pdf|doc|docx|png|jpg|jpeg|webp|txt)$/i.test(file.name))throw new Error('PDF, DOC, DOCX, PNG, JPG, WEBP, TXT')
 if(!file.size||file.size>2*1024*1024)throw new Error('2 MB max')
 const data=await new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=()=>reject(new Error('File read error'));r.readAsDataURL(file)})
 return {name:file.name,data}
}
export function downloadAttachment(a:Attachment){
 const bytes=Uint8Array.from(atob(a.data),c=>c.charCodeAt(0));const url=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}));const link=document.createElement('a');link.href=url;link.download=a.name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
