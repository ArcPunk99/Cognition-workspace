import { promises as fs } from 'node:fs'
import path from 'node:path'
import {randomUUID} from 'node:crypto'
import {vault} from './tasks.js'

const tables={tasks:'任务清单.md',intents:'意图表.md',results:'结论表.md',raw:'原始资料/原始资料表.md',products:'产物表.md',log:'操作日志.md'}
const actionHeader='| id | 所属 Task | 目标 | 状态 | 执行过程 | 形成时间 | 关联意图 |\n|----|----|----|----|----|----|----|\n'
const stamp=()=>new Date().toLocaleString('sv-SE',{timeZone:'Asia/Shanghai'})+' Asia/Shanghai'
const line=s=>s.trim().slice(1,-1).split(/(?<!\\)\|/).map(v=>v.trim().replaceAll('\\|','|'))
const format=cells=>'| '+cells.map(v=>String(v??'').replaceAll('\n',' ').replaceAll('|','\\|')).join(' | ')+' |'
function table(text){
  const lines=text.split(/\r?\n/)
  const start=lines.findIndex((l,i)=>l.startsWith('|')&&/^\s*\|\s*:?-+/.test(lines[i+1]||''))
  if(start<0)throw Error('表头缺失，请检查 Markdown 文件')
  const keys=line(lines[start]), rows=[]
  let end=start+2
  for(;end<lines.length&&lines[end].startsWith('|');end++){
    const cells=line(lines[end]);if(cells.length!==keys.length)throw Error('表格列数不一致')
    rows.push(Object.fromEntries(keys.map((k,i)=>[k,cells[i]])))
  }
  return {keys,rows,edit(row,add){
    const index=add?end:start+2+rows.findIndex(r=>r.id===row.id)
    if(!add&&!rows.some(r=>r.id===row.id))throw Error('记录不存在')
    lines.splice(index,add?0:1,format(keys.map(k=>row[k])))
    return lines.join(text.includes('\r\n')?'\r\n':'\n')
  }}
}
const next=(rows,p)=>p+'-'+String(1+Math.max(0,...rows.map(r=>Number(r.id?.match(new RegExp('^'+p+'-(\\d+)$'))?.[1]||0)))).padStart(3,'0')
function segment(v){if(typeof v!=='string'||!v.trim()||v!==v.trim()||v.length>100||v.startsWith('.')||/[. ]$|[<>:"/\\|?*\x00-\x1f]/.test(v)||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(v))throw Error('目录名无效');return v}
async function file(base,rel){
  const parts=rel.split('/').map(segment)
  let f=base
  for(const part of parts){f=path.join(f,part);const stat=await fs.lstat(f).catch(e=>{if(e.code!=='ENOENT')throw e});if(stat?.isSymbolicLink())throw Error('请使用库内实际文件')}
  return f
}
const get=async f=>fs.readFile(f,'utf8').catch(e=>{if(e.code!=='ENOENT')throw e;return null})
export const liveModels=new Map()
export async function projects(){
  const root=await fs.realpath(vault), list=await get(await file(root,'项目总表.md'))
  if(!list)return []
  const found=[]
  for(const row of table(list).rows){
    const dir= row['项目目录'].replace(/\/$/,'')
    const dest=await file(root,dir+'/任务清单.md')
    if(await get(dest)!==null)found.push({...row,dir})
  }
  return found
}
const pending=new Map()
export async function workflow(project,fn){
  const previous=pending.get(project)||Promise.resolve()
  const work=previous.catch(()=>{}).then(async()=>{
    const pr=(await projects()).find(p=>p.dir===project);if(!pr)throw Error('未找到表驱动项目')
    const dir=await file(await fs.realpath(vault),pr.dir), journal=path.join(dir,'.dsh-workflow-pending.json')
    async function apply(changes){
      for(const [rel,{before,after}] of Object.entries(changes)){
        const dest=await file(dir,rel),current=await get(dest)
        if(current===after)continue
        if(current!==before)throw Error('文件已被其他编辑修改，请先核对：'+rel)
        await fs.mkdir(path.dirname(dest),{recursive:true})
        const temp=dest+'.'+randomUUID()+'.tmp'
        await fs.writeFile(temp,after,{flag:'wx'});await fs.rename(temp,dest)
      }
      await fs.unlink(journal)
    }
    const interrupted=await get(journal);if(interrupted)await apply(JSON.parse(interrupted))
    const changes={}, read=async rel=>Object.hasOwn(changes,rel)?changes[rel].after:get(await file(dir,rel))
    async function write(rel,after){const before=await read(rel);changes[rel]={before:Object.hasOwn(changes,rel)?changes[rel].before:before,after}}
    async function rows(rel){const s=await read(rel);return s===null?[]:table(s).rows}
    async function edit(rel,row,add=false){const s=await read(rel);if(s===null)throw Error('缺少 '+rel);await write(rel,table(s).edit(row,add))}
    const model={project:pr}
    for(const [key,rel] of Object.entries(tables))if(key!=='log')model[key]=await rows(rel)
    const actionsFile=t=>segment(t['任务目录'].replace(/\/$/,''))+'/行动表.md'
    model.actions=[]
    for(const task of model.tasks)model.actions.push(...await rows(actionsFile(task)))
    liveModels.set(project,model)
    const result=await fn({model,read,write,edit,actionsFile})
    if(Object.keys(changes).length){
      await fs.writeFile(journal,JSON.stringify(changes),{flag:'wx'})
      await apply(changes)
    }
    return result
  })
  pending.set(project,work)
  try{return await work}finally{if(pending.get(project)===work)pending.delete(project)}
}
const clean=(value,max=1600)=>{if(typeof value!=='string'||!value.trim()||value.length>max)throw Error('请填写有效内容');return value.trim()}
export async function transact(project,a){
 return workflow(project,async({model:m,read,write,edit,actionsFile})=>{
  const task=m.tasks.find(t=>t.id===a.task)
  if(a.task&&!task)throw Error('找不到所选任务')
  const pid=m.project.id,time=stamp(),taskId=task?.id||''
  const log=async(action,id,detail)=>{const s=await read(tables.log);if(s===null)throw Error('缺少操作日志');await write(tables.log,s.trimEnd()+'\n'+format([time,'DSH 工作台',action,id,detail])+'\n')}
  if(a.op==='propose'){
    const ids=[]
    for(const p of a.items){
      const text=clean(p.text),src=clean(a.source),knowledge=p.kind==='结论'
      if(!knowledge&&p.kind!=='意图')throw Error('候选类型无效')
      const list=knowledge?m.results:m.intents, field=knowledge?'结论本身':'意图本身'
      const existing=list.find(r=>r['所属 Task']===taskId&&r[field]===text && (knowledge || r['来源或依据']===src))
      if(existing){ids.push(existing.id);continue}
      let row={id:next(list,knowledge?'K':'I'),'所属项目':pid,'所属 Task':taskId,[field]:text,'形成时间':time,'状态':'候选'}
      if(knowledge){
        if(!['事实','信息','已执行步骤','认知'].includes(p.category))throw Error('结论种类无效')
        let r=m.raw.find(r=>r['来源']===src)
        if(!r){
          const id=next(m.raw,'R'),loc='原始资料/'+id+' DSH 发言.md'
          r={id,'所属项目':pid,'形态':'对话','标题或简述':'DSH 发言','来源':src,'到达时间':time,'库中位置':loc}
          if(await read(loc)!==null)throw Error('来源文件已存在')
          await write(loc,clean(a.quote,50000)+'\n');await edit(tables.raw,r,true);m.raw.push(r);await log('登记发言',id,src)
        }
        Object.assign(row,{'种类':p.category,'依据':r.id})
      }else row['来源或依据']=src
      await edit(knowledge?tables.results:tables.intents,row,true);list.push(row);ids.push(row.id);await log('登记候选',row.id,src)
    }
    return ids
  }
  if(a.op==='raw'||a.op==='product'){
    const raw=a.op==='raw',title=segment(clean(a.title,80)),body=clean(a.body,1500000)
    if(!raw&&task?.['状态']!=='已完成')throw Error('请先确认 Task 结束')
    const source=clean(a.origin,1000), list=raw?m.raw:m.products
    const known=list.find(r=>raw?r['标题或简述']===title&&r['来源']===source:r['标题']===title&&r['所属 Task']===taskId)
    if(known){if((await read(known['库中位置'].replace(project+'/','')))===a.body)return known.id;throw Error('已有同名记录，请核对原件或版本')}
    const id=next(list,raw?'R':'Y')
    const loc=raw?'原始资料/'+id+' '+title+'.md':segment(task['任务目录'].replace(/\/$/,''))+'/'+id+' '+title+'.md'
    if(await read(loc)!==null)throw Error('目标文件已存在')
    const row=raw?{id,'所属项目':pid,'形态':'文本','标题或简述':title,'来源':source,'到达时间':time,'库中位置':loc}:
      {id,'所属项目':pid,'所属 Task':taskId,'标题':title,'服务目标':source,'形成时间':time,'库中位置':project+'/'+loc}
    await write(loc,a.body);await edit(raw?tables.raw:tables.products,row,true);await log('确认保存',id,loc)
    return id
  }
  if(a.op==='linkRaw'){
    const row=m.raw.find(r=>r.id===a.id)
    if(!row)throw Error('资料不存在')
    const action=m.actions.find(r=>r.id===a.action),intent=m.intents.find(r=>r.id===a.intent)
    if((a.action&&!action)||(a.intent&&!intent)||(!action&&!intent))throw Error('请选择需要关联的记录')
    if(row['关联 Action']&&action&&row['关联 Action']!==action.id||row['关联意图']&&intent&&row['关联意图']!==intent.id)throw Error('已有不同关联，请核对')
    await edit(tables.raw,{...row,'关联 Action':action?.id||row['关联 Action'],'关联意图':intent?.id||row['关联意图']})
    await log('确认关联',row.id,[action?.id,intent?.id].filter(Boolean).join('、'));return row.id
  }
  const group={start:'tasks',result:'results',action:'actions',finish:'tasks',convert:'intents',closeIntent:'intents'}[a.op]
  const r=m[group]?.find(r=>r.id===a.id);if(!r)throw Error('找不到操作对象')
  if(a.expected!==r['状态'])throw Error('记录状态已变化，请刷新')
  let rel=tables[group], patch={}, note=''
  if(a.op==='result'&&r['状态']==='候选'&&['已确认','已否认'].includes(a.to))patch={'状态':a.to}
  else if(a.op==='closeIntent'&&r['状态']!=='已完成')patch={'状态':'已完成'}
  else if(a.op==='action'&&((r['状态']==='候选'&&a.to==='进行中')||(r['状态']==='进行中'&&a.to==='已完成'))){
    const owner=m.tasks.find(t=>t.id===r['所属 Task']);rel=actionsFile(owner);patch={'状态':a.to}
  }else if((a.op==='finish'&&r['状态']!=='已完成')||(a.op==='start'&&['待启动','暂停'].includes(r['状态']))){
    if(a.op==='start'&&r['前置任务']&&!m.tasks.some(t=>t.id===r['前置任务']&&t['状态']==='已完成'))throw Error('前置任务尚未结束')
    const status=a.op==='start'?'进行中':'已完成'
    const dir=segment(r['任务目录'].replace(/\/$/,'')), f=dir+'/'+segment(r['标题'])+'.md',s=await read(f)
    if(!s||!/^\|\s*状态\s*\|[^|\n]*\|/m.test(s))throw Error('任务页缺少状态')
    await write(f,s.replace(/^\|\s*状态\s*\|[^|\n]*\|/m,'| 状态 | '+status+' |'));patch={'状态':status}
  }else if(a.op==='convert'&&r['状态']==='候选'){
    const goal=clean(a.goal)
    if(a.to==='Action'){
      if(!task||task['状态']!=='进行中')throw Error('请选择未完成的任务')
      const id=next(m.actions,'A');await edit(actionsFile(task),{id,'所属 Task':task.id,'目标':goal,'状态':'进行中','执行过程':'','形成时间':time,'关联意图':r.id},true)
      patch={'所属 Task':task.id,'状态':'已转化','生成对象':id};note=id
    }else if(a.to==='Task'){
      const title=segment(clean(a.title,80)), id=next(m.tasks,'T'),f=title+'/'+title+'.md'
      if(await read(f)!==null||m.tasks.some(t=>t['标题']===title))throw Error('同名任务已存在')
      const dep=a.prior||'';if(dep&&!m.tasks.some(t=>t.id===dep))throw Error('找不到前置任务')
      const row={id,'所属项目':pid,'标题':title,'目标':goal,'状态':'待启动','前置任务':dep,'形成时间':time,'任务目录':title+'/'}
      if(await read(title+'/行动表.md')!==null)throw Error('任务目录已有行动表')
      await write(f,'# '+title+'\n\n| 字段 | 内容 |\n|----|----|\n'+Object.entries(row).map(kv=>format(kv)).join('\n')+'\n')
      await write(title+'/行动表.md','# 行动表\n\n'+actionHeader);await edit(tables.tasks,row,true)
      patch={'状态':'已转化','生成对象':id,'所属 Task':''};note=id
    }else throw Error('请选择生成对象')
  }else throw Error('当前状态不能执行此操作')
  await edit(rel,{...r,...patch});await log('人工确认',r.id,patch['状态']+' '+note)
  return note||r.id
 })
}
