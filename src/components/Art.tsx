import { useState } from 'react'
import type { Category, Item } from '../types'

export const illustrations:Record<Category,string> = {
  buildings:'cannon', walls:'wall', heroes:'barbarian-king-icon', lab:'flask.png', pets:'unicorn-icon', equipment:'giant-gauntlet'
}
export function Art({item,name,size=42,className=''}:{item?:Item;name?:string;size?:number;className?:string}){
  const [unavailable, setUnavailable] = useState('')
  const id=name??item?.id??'hammer'
  const asset=unavailable===id?illustrations[item?.category??'buildings']:id
  return <img alt="" draggable={false} width={size} height={size} className={'art '+className}
    style={{width:size,height:size}} src={import.meta.env.BASE_URL+'assets/'+asset+(asset.includes('.')?'':'.webp')}
    onError={()=>setUnavailable(id)}/>
}
