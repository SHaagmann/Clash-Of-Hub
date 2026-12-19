// Only the embedded Windows build may use the loopback transport. Neither a
// query parameter nor imported data can enable it on GitHub Pages.
export const desktop=import.meta.env?.MODE==='desktop'

export async function localRequest(path:string,signal:AbortSignal,token?:string){
  if(!desktop||location.origin!=='http://127.0.0.1:38765')throw new Error('Lokaler Start erforderlich.')
  const headers:Record<string,string>={'X-ClashHub':'1'}
  if(token)headers.Authorization='Bearer '+token
  return fetch('/local/'+path,{
    method:'POST',mode:'same-origin',credentials:'omit',cache:'no-store',
    referrerPolicy:'same-origin',redirect:'error',headers,signal,
  })
}
