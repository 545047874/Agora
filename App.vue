<script setup lang="ts">
import {computed,ref,onMounted,toRaw,nextTick} from 'vue'
import {db,samples,type Paper,type Note} from './library'
const docs=ref<Paper[]>([]), id=ref(localStorage.agora||'0'), q=ref(''),side=ref('')
const doc=computed(()=>docs.value.find(x=>x.id===id.value)||docs.value[0])
const results=computed(()=>docs.value.filter(d=>[d.title,d.body,d.topic].join(' ').toLowerCase().includes(q.value.trim().toLowerCase())))
const reader=ref<HTMLElement>(), dialog=ref<HTMLDialogElement>(), title=ref(''),body=ref(''),topic=ref(''),error=ref('')
const selection=ref<Note>(),active=ref(-1),size=ref(19)
onMounted(async()=>{
 try{
 await db.transaction('rw',db.papers,async()=>{if(!await db.papers.count())await db.papers.bulkPut(samples)})
 docs.value=await db.papers.reverse().toArray()
 }catch{error.value='无法打开本地资料库，请允许浏览器使用 IndexedDB。'}
})
const segments=computed(()=>{
 const {notes,body}=doc.value
 const edges=[...new Set([0,body.length,...notes.flatMap(n=>[n.start,n.end])])].sort((a,b)=>a-b)
 return edges.slice(0,-1).map((a,i)=>({a,text:body.slice(a,edges[i+1]),highlight:notes.some(n=>n.start<=a&&n.end>a)}))
})
function panel(name:string){
 if(matchMedia('(max-width:980px)').matches)side.value=side.value===name?'':name
 else document.querySelector<HTMLElement>(name==='library'?'nav input':'aside textarea')?.focus()
}
function choose(d:Paper){
 id.value=localStorage.agora=d.id; side.value='';selection.value=undefined;active.value=-1
 document.querySelector('main')?.scrollTo(0,0)
}
async function save(d=doc.value){
 try{await db.papers.put(structuredClone(toRaw(d)));error.value='';return true}
 catch{error.value='本地保存失败，请导出资料备份。';return false}
}
async function add(){
 const d={id:Date.now().toString(),title:title.value.trim(),topic:topic.value.trim()||'我的资料',body:body.value.trim(),notes:[]}
 if(!d.title||!d.body)return
 if(!await save(d))return
 docs.value.unshift(d);q.value=title.value=body.value=topic.value='';choose(d);dialog.value?.close()
}
async function file(e:Event){
 const f=(e.target as HTMLInputElement).files?.[0]
 if(f){title.value=f.name.replace(/\.[^.]+$/,'');body.value=await f.text()}
}
function select(){
 const s=getSelection(),r=reader.value
 selection.value=undefined
 if(!s?.rangeCount||!r||!s.toString().trim())return
 const range=s.getRangeAt(0)
 if(!r.contains(range.commonAncestorContainer))return
 const before=range.cloneRange();before.selectNodeContents(r);before.setEnd(range.startContainer,range.startOffset)
 const start=before.toString().length
 selection.value={start,end:start+range.toString().length,note:''}
}
async function highlight(edit:boolean){
 if(!selection.value)return
 const n=selection.value
 doc.value.notes.push(n);selection.value=undefined;getSelection()?.removeAllRanges()
 active.value=doc.value.notes.length-1;side.value=edit?'notes':''
 save();await nextTick()
 const el=document.getElementById('note'+active.value)
 el?.scrollIntoView({block:'nearest'})
 if(edit)el?.querySelector('textarea')?.focus()
}
function locate(n:Note,i:number){
 active.value=i;side.value=''
 document.getElementById('s'+n.start)?.scrollIntoView({block:'center'})
}
function backup(){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(docs.value,null,2)],{type:'application/json'}));a.download='Agora.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
</script>
<template>
<div v-if="error" role="alert">{{error}}</div>
<header><strong><svg width="31" height="27" viewBox="0 0 32 27" fill="currentColor"><path d="M0 26 13 1h6L6 26Zm10 0 11-21 3 6-8 15Zm10 0 6-11 6 11z"/></svg>Agora</strong><button @click="panel('library')">资料库</button><small>个人知识工作台</small><b></b><button @click="backup">导出资料</button><button class="primary" @click="dialog?.showModal()">＋ 导入文章</button></header>
<section v-if="doc">
<nav :class="{show:side==='library'}"><input type="search" placeholder="搜索标题、正文…" aria-label="搜索资料" v-model="q">
<h4>全部资料　{{results.length}}</h4>
<button v-for="d in results" :key="d.id" :class="{current:doc.id===d.id}" @click="choose(d)">{{d.title}}<small>{{d.topic}}　/　{{d.notes.length}} 条摘录</small></button>
<p v-if="!results.length">没有匹配的文章</p>
<footer>仅保存在当前浏览器</footer></nav>
<main><div class="bar"><span>{{doc.topic}}</span><b></b><button aria-label="缩小字号" @click="size=Math.max(15,size-2)">A−</button><button aria-label="放大字号" @click="size=Math.min(29,size+2)">A＋</button><button @click="panel('notes')">批注 {{doc.notes.length}}</button></div>
<article><h1>{{doc.title}}</h1><small>{{doc.id.length===1?'Agora 双语练习':'个人导入'}}　 /　 选中文字即可高亮或批注</small>
<div class="text" ref="reader" :style="{fontSize:size+'px'}" @mouseup="select" @keyup="select" @touchend="select"><span v-for="s in segments" :key="s.a" :id="'s'+s.a" :class="{marked:s.highlight,focus:doc.notes[active]?.start===s.a}">{{s.text}}</span></div></article>
<div v-if="selection" class="tools"><button @mousedown.prevent @click="highlight(false)">高亮</button><button @mousedown.prevent @click="highlight(true)">写批注</button><button @click="selection=undefined">×</button></div></main>
<aside :class="{show:side==='notes'}"><h3>摘录与批注 <small>{{doc.notes.length}}</small></h3>
<p v-if="!doc.notes.length">选中原文，留下第一条摘录。</p>
<div v-for="(n,i) in doc.notes" :key="doc.id+'-'+i" :id="'note'+i" class="note">
<button class="quote" @click="locate(n,i)">{{doc.body.slice(n.start,n.end)}}</button>
<textarea rows="3" aria-label="批注内容" v-model="n.note" @input="save()" placeholder="写下你的想法…"></textarea>
<div class="actions"><button @click="locate(n,i)">定位原文 ↗</button><button @click="doc.notes.splice(i,1);active=-1;save()">移除</button></div></div></aside>
</section>
<dialog ref="dialog"><form @submit.prevent="add"><h3>导入文章</h3><input type="file" accept=".txt,.md" @change="file"><input placeholder="文章标题" required v-model="title"><input placeholder="主题（选填）" v-model="topic"><textarea required placeholder="粘贴原文或选择 TXT、Markdown 文件" v-model="body" rows="10"></textarea><div>{{error}}</div><button type="button" @click="dialog?.close()">取消</button><button class="primary" :disabled="!title.trim()||!body.trim()">保存并阅读</button></form></dialog>
</template>
