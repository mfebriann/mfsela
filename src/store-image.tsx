import { useState, type ComponentPropsWithRef } from 'react'
import perfumeFallback from './assets/perfume-fallback.webp?inline'

export const perfumePlaceholder = {backgroundImage: `url("${perfumeFallback}")`}

export function StoreImage({src, alt, className, style, ...props}: Omit<ComponentPropsWithRef<'img'>,'onError'|'srcSet'> & {alt:string}) {
  const [failedSource,setFailedSource] = useState<string>()
  return <img {...props} alt={alt} className={className ? 'store-image '+className : 'store-image'}
    style={{...perfumePlaceholder,...style}} src={src && src!==failedSource ? src : perfumeFallback}
    onError={()=>setFailedSource(src)}/>
}
