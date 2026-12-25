import test from 'node:test'
import assert from 'node:assert/strict'
import handler from '../api/nutrition.js'
import {quickMeal,findFoods} from '../server/catalog.js'
import {materialize,createReview} from '../src/meal.js'
import indian from '../server/data/indb.js'
import legacy from '../server/data/usda.js'

async function call(mode,text){
 const res={setHeader(){},status(status){this.code=status;return this},json(data){this.data=data}}
 await handler({method:'POST',body:{mode,text},headers:{'content-type':'application/json'}},res)
 assert.equal(res.code,200)
 return res.data
}
test('screenshot flows need no keys or external calls',async t=>{
 const env=process.env
 process.env={...env,GROQ_API_KEY:'',USDA_API_KEY:''}
 t.after(()=>{process.env=env})
 t.mock.method(global,'fetch',()=>assert.fail('Unexpected provider request'))
 const response=await call('analyse','2 rotis and dal')
 const [roti,dal]=createReview(response.foods).map(materialize)
 assert.deepEqual([roti.amount,dal.amount],[72,150])
 assert.deepEqual([roti.calories,dal.calories],[145.7,92.9])
 const mango=await call('search','mango')
 assert.equal(mango.exact,true)
 assert.equal(mango.choices[0].id,169910)
 assert.equal(mango.choices[0].macros.calories,60)
 assert.equal((await call('search','mangoes')).choices[0].label,'Mangos, raw')
 assert.equal((await call('search','paneer')).exact,false)
})
test('INDB and SR records contain complete nonnegative macros',()=>{
 assert.equal(indian.length,1014)
 assert.equal(legacy.length,7793)
 for(const [id,label,...m] of [...indian,...legacy])assert.ok(id&&label&&m.length===4&&m.every(n=>Number.isFinite(n)&&n>=0))
})
test('never silently drop unmatched items or invalid quantities',()=>{
 for(const text of ['2 rotis and mystery curry','-2 roti','0 dal','8kg rice','1000000g dal'])assert.equal(quickMeal(text),undefined)
})
test('regional aliases and shorthand',()=>{
 for(const [s,amounts] of [['do roti aur ek katori dal',[72,150]],['2 eggs and a banana',[100,118]],['दो रोटी और दाल',[72,150]],['1/2 katori dahi',[75]],['rajma chawal',[150,150]],['2 idlis with sambar',[60,150]],['150g rice, 1 roti',[150,36]]])assert.deepEqual(quickMeal(s).foods.map(f=>f.parts[0].grams),amounts,s)
 assert.equal(findFoods('palak paneer')[0].id,'ASC215')
})
