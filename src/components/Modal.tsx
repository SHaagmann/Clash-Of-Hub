import {useEffect, useRef, type ReactNode} from 'react'
import { X } from 'lucide-react'

export function Modal({title,onClose,children}:{title:string;onClose:()=>void;children:ReactNode}){
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const dialog=ref.current!
    dialog.showModal()
    return ()=>dialog.close()
  },[])
  return <dialog ref={ref} aria-label={title} className="dialog"
    onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===ref.current)onClose()}}>
    <div>
      <div className="between dialog-title">
        <h2>{title}</h2>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Schließen"><X size={19}/></button>
      </div>
      {children}
    </div>
  </dialog>
}
