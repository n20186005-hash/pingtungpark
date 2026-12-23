// Source wrapper compiled by the existing Cloudflare adapter before asset handling.
// @ts-nocheck -- adapter runtime supplies the fetch contract.
import astroHandler from '@astrojs/cloudflare/entrypoints/server';
import { analyticsFramePath, analyticsFrameResponse } from './lib/analytics-frame.mjs';
const APEX_HOST='pingtungpark.com';
export default {
 async fetch(request:Request,env:Record<string,unknown>,ctx:unknown):Promise<Response>{
  const url=new URL(request.url);
  const isAnalyticsFrame=url.pathname===analyticsFramePath||url.pathname===analyticsFramePath+'/';
  if(isAnalyticsFrame&&(request.method==='GET'||request.method==='HEAD')){
   if(url.pathname!==analyticsFramePath||url.search){
    url.pathname=analyticsFramePath;url.search='';
    if(url.hostname===APEX_HOST||url.hostname==='www.'+APEX_HOST){url.protocol='https:';url.hostname=APEX_HOST;}
    return new Response(null,{status:308,headers:{Location:url.href,'Cache-Control':'no-store, no-transform','X-Robots-Tag':'noindex, nofollow'}});
   }
  }
  const canonicalHost=url.hostname===APEX_HOST||url.hostname==='www.'+APEX_HOST;
  if(canonicalHost&&(url.protocol==='http:'||url.hostname==='www.'+APEX_HOST)){
   url.protocol='https:';url.hostname=APEX_HOST;return Response.redirect(url.toString(),301);
  }
  const response=isAnalyticsFrame ? analyticsFrameResponse(request.method) : await astroHandler.fetch(request,env,ctx);
  const headers=new Headers(response.headers);
  headers.set('X-Content-Type-Options','nosniff');
  if(!isAnalyticsFrame)headers.set('Referrer-Policy','strict-origin-when-cross-origin');
  headers.set('Permissions-Policy','geolocation=(), camera=(), microphone=()');
  if(canonicalHost&&url.protocol==='https:')headers.set('Strict-Transport-Security','max-age=31536000; includeSubDomains');
  if(response.status===404)headers.set('X-Robots-Tag','noindex, follow');
  if(!isAnalyticsFrame&&headers.get('Content-Type')?.includes('text/html'))headers.set('Cache-Control','no-store');
  return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
 }
};
