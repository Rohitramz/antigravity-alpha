// Opt-in, live evaluation. Requires Node 22+, local server-side keys and network.
// Uses synthetic descriptions only. Defaults to ONE meal to preserve the free allowance.
import {analyse} from '../server/providers.js'
import {createReview,materialize} from '../src/meal.js'
const dishes=[
 ['2 plain rotis','roti|chapati|phulka|flatbread'],
 ['1 bowl of dal','dal|daal|lentil'],
 ['100 g of cooked rice','rice'],
 ['2 boiled eggs','egg'],
 ['1 glass of milk','milk'],
 ['aadha katori dahi','dahi|curd|yogurt|yoghurt'],
 ['1 masala dosa','dosa'],
 ['150 g of grilled chicken breast','chicken'],
 ['one banana','banana'],
 ['1 small cup of chai without sugar','chai|tea']
]
const sides=['',' and one apple',' with 20 g almonds',' plus a pear',' and a slice of toast',' and a mango',' plus 50 grams of peanuts',' and a small orange',' and 1 cup of coffee',' with one idli']
const cases=sides.flatMap(side=>dishes.map(([food,expected])=>({text:food+side,expected})))
const offset=Number(process.argv[2]??0),count=Number(process.argv[3]??1)
if(!Number.isInteger(offset)||!Number.isInteger(count)||offset<0||count<1||offset+count>cases.length)throw Error('Choose a start index from 0 to 99 and a count within the 100 cases.')
for(const c of cases.slice(offset,offset+count)){
 const start=Date.now()
 try{
 const {foods}=await analyse(c.text,[])
 const draft=createReview(foods)
 console.log(JSON.stringify({input:c.text,ms:Date.now()-start,firstDishRecognised:new RegExp(c.expected,'i').test(foods[0].name),reviewNeeded:draft.some(f=>!materialize(f)),dishes:draft.map(f=>({name:f.name,portion:f.portion,parts:f.parts.map(p=>({query:p.query,grams:p.grams,match:p.choice?.label}))}))}))
 }catch(e){console.error(c.text,e.message);if(e.status!==400){process.exitCode=1;break}}
 if(count>1)await new Promise(resolve=>setTimeout(resolve,10500))
}
