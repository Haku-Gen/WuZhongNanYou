
/* 官方 body_morph.glb 分 3 片存放（适配 GitHub 单文件 100MB 限制），运行时无缝合并 */
(function(){var _f=window.fetch?window.fetch.bind(window):null;if(!_f)return;var cache=null;
window.fetch=function(input,init){var u=typeof input==='string'?input:(input&&input.url)||'';
if(/models\/orig\/body_morph\.glb($|\?)/.test(u)&&!/part\d/.test(u)){
 if(cache)return Promise.resolve(new Response(cache,{status:200,headers:{'Content-Type':'model/gltf-binary','Content-Length':String(cache.size)}}));
 var idx=u.indexOf('models/orig/body_morph.glb');var base=u.slice(0,idx)+'models/orig/body_morph.glb';var ps=[],p=Promise.resolve();
 for(var i=1;i<=3;i++){(function(k){p=p.then(function(){return _f(base+'.part'+k);}).then(function(r){if(!r.ok)throw new Error('body part '+k+' HTTP '+r.status);return r.arrayBuffer();}).then(function(b){ps.push(b);});})(i);}
 return p.then(function(){var len=0;ps.forEach(function(b){len+=b.byteLength;});var out=new Uint8Array(len),off=0;ps.forEach(function(b){out.set(new Uint8Array(b),off);off+=b.byteLength;});cache=new Blob([out],{type:'model/gltf-binary'});return new Response(cache,{status:200,headers:{'Content-Type':'model/gltf-binary','Content-Length':String(len)}});});
}
return _f(input,init);};})();
