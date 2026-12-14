import Dexie, { type EntityTable } from 'dexie'
export type Note={start:number,end:number,note:string}
export type Paper={id:string,title:string,topic:string,body:string,notes:Note[]}
export const db=new Dexie('Agora') as Dexie & {papers:EntityTable<Paper,'id'>}
db.version(1).stores({papers:'id'})
export const samples:Paper[]=[
['The art of changing your mind','哲学','Imagine a debate in which the winner is the first person to change their mind. What would the speakers do differently? They might begin by asking a question they usually avoid: what evidence would persuade me that I am wrong?\n\n在一场辩论里，如果率先改变想法的人获胜，双方会怎样发言？他们或许会先问自己，什么证据能让我承认判断有误？\n\nA belief is easier to examine when it makes a prediction. Take the claim that a quieter library helps everyone think. Before changing the rules, ask what you expect to see. Will readers stay longer, finish more pages, or remember more the next day?\n\n把一个信念写成预测，更容易看出它能否经受检验。比如，安静的图书馆真的让所有人更专注吗？读者停留更久、读完更多页，还是第二天记得更多？\n\nThese measures can disagree. Students might read faster in silence but remember more after a conversation. The most useful result of a debate may be a much better question.\n\n这些指标可能指向不同结论。学生也许在安静中读得更快，却在讨论后记得更牢。一次辩论最有价值的收获，也许是一个更好的问题。'],
['Who sets the agenda?','国际关系','Two coastal cities agree to meet about shipping. One sends an economist, the other a marine biologist. Even before the meeting begins, the two cities have made different guesses about the problem they are trying to solve.\n\n两座沿海城市商谈航运，一方派来经济学家，另一方派来海洋生物学家。谈判还没开始，他们对问题的理解就已不同。\n\nRead a diplomatic statement twice. First list the problems it names. Then list the people who would have chosen a different agenda.\n\n读一份外交声明时，先列出它关注的问题，再想想哪些人会选择另一份议程。'],
['Reading between the lines','英语精读','Compare “The plan will cut delays” with “The plan could cut delays.” A single word changes how much the writer promises.\n\n比较 will 与 could。把一句新闻改写成更强和更弱的两种说法，再回到原文检查证据能支撑哪一种。']
].map(([title,topic,body],i)=>({id:String(i),title,topic,body,notes:[]}))
for(const [quote,note] of [['what evidence would persuade me that I am wrong?', '读评论前先写下自己的答案，再看作者给了什么证据。'],['A belief is easier to examine when it makes a prediction.', '把观点改写成可以检验的预测。']]){
 const start=samples[0].body.indexOf(quote)
 samples[0].notes.push({start,end:start+quote.length,note})
}
