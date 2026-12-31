import { products, type Product } from './demo-data';

export type QuizAnswers = Record<'activity'|'duration'|'intensity'|'goal'|'hunger'|'diet'|'format'|'drink'|'budget', string>;
export const quizQuestions = [
  { key:'activity', title:'¿Qué hiciste hoy?', copy:'Elige la actividad que más se parece a tu día.', options:[['strength','Pesas o fuerza'],['cardio','Cardio, correr o bici'],['mixed','Deporte o entrenamiento mixto'],['rest','Descanso o actividad suave']] },
  { key:'duration', title:'¿Cuánto tiempo te moviste?', copy:'Cuenta el tiempo de tu actividad principal.', options:[['short','Menos de 30 minutos'],['medium','Entre 30 y 60 minutos'],['long','Más de una hora']] },
  { key:'intensity', title:'¿Cómo estuvo la intensidad?', copy:'Piensa en cómo sentiste el esfuerzo.', options:[['low','Suave · podía conversar'],['medium','Moderada · me exigí un poco'],['high','Alta · lo di todo']] },
  { key:'goal', title:'¿Qué buscas en tu comida?', copy:'Queremos ayudarte a elegir del menú.', options:[['protein','Priorizar proteína'],['light','Algo ligero'],['balanced','Una opción balanceada'],['enjoy','Sabor y un buen antojo']] },
  { key:'hunger', title:'¿Qué tanta hambre tienes?', copy:'El combo también debe encajar con tu apetito.', options:[['small','Poquita · algo práctico'],['medium','Normal · una comida completa'],['large','Mucha · quiero quedar satisfecho']] },
  { key:'diet', title:'¿Cómo prefieres comer?', copy:'Filtraremos los ingredientes del catálogo.', options:[['all','Como de todo'],['vegetarian','Sin carne ni pescado'],['plant','Solo ingredientes vegetales']] },
  { key:'format', title:'¿Qué plato te provoca?', copy:'Tu gusto tiene la última palabra.', options:[['any','Sorpréndeme'],['bowl','Un bowl'],['wrap','Wrap o sándwich']] },
  { key:'drink', title:'¿Y para tomar?', copy:'Elige el sabor que acompaña tu día.', options:[['any','Sorpréndeme'],['chocolate','Chocolate o cacao'],['fruit','Algo frutal'],['vanilla','Vainilla y banana']] },
  { key:'budget', title:'¿Cuál es tu presupuesto?', copy:'Primero tu plato. Sumamos bebida y acompañamiento cuando caben en tu presupuesto.', options:[['45000','Hasta $45.000'],['60000','Hasta $60.000'],['80000','Hasta $80.000'],['999999','Sin límite']] },
] as const;

const plant = new Set(['veggie','cacao','mango','helado-mango']);
const vegetarian = new Set([...plant,'panini','cookie','shake','vainilla','helado-cacao','helado-fresa','helado-vainilla']);
export type QuizRecommendation = {main:Product;drink?:Product;side?:Product;items:Product[];total:number};
export function recommendCombo(a:QuizAnswers):QuizRecommendation|null {
  if (quizQuestions.some(q=>!q.options.some(o=>o[0]===a[q.key]))) return null;
  const eligible = products.filter(p=>a.diet==='plant'?plant.has(p.id):a.diet==='vegetarian'?vegetarian.has(p.id):true);
  const mains=eligible.filter(p=>p.category==='Bowls'||['wrap','panini','snack'].includes(p.id));
  const drinks=eligible.filter(p=>p.category==='Bebidas');
  const sides=eligible.filter(p=>p.category==='Helados'||['cookie','snack'].includes(p.id));
  const active=a.activity!=='rest';
  function mainScore(p:Product){
    let score=0;
    if(a.activity==='strength'||a.activity==='mixed'||a.goal==='protein')score+=p.protein*2;
    if(active&&(a.duration==='long'||a.intensity==='high'||a.activity==='cardio'))score+=p.carbs;
    if(a.goal==='light'||a.hunger==='small')score-=p.calories/5;
    if(a.hunger==='large')score+=p.calories/8;
    if(a.goal==='balanced')score+=p.goals.includes('Mantenimiento')?25:0;
    if(a.format==='bowl'&&p.category==='Bowls')score+=100;
    if(a.format==='wrap'&&p.category==='Sandwich')score+=100;
    return score;
  }
  function drinkScore(p:Product){
    let score=a.goal==='protein'?p.protein:0;
    if(a.drink==='chocolate'&&['shake','cacao'].includes(p.id))score+=90;
    if(a.drink==='fruit'&&p.id==='mango')score+=90;
    if(a.drink==='vanilla'&&p.id==='vainilla')score+=90;
    if(a.goal==='light')score-=p.calories/10;
    return score;
  }
  let best:QuizRecommendation|null=null, bestScore=-Infinity;
  for(const main of mains)for(const drink of [undefined,...drinks])for(const side of [undefined,...sides]){
    if(side?.id===main.id)continue;
    const items=[main,drink,side].filter((p):p is Product=>!!p);
    const total=items.reduce((sum,p)=>sum+p.price,0);
    if(total>Number(a.budget))continue;
    const sideScore=!side?0:a.goal==='enjoy'&&side.category==='Helados'?25:a.goal==='protein'?side.protein:a.hunger==='small'?-side.calories/10:side.calories/25;
    // Prefer a complete meal, then a pair, while never exceeding the cap.
    const score=items.length*1000+mainScore(main)+(drink?drinkScore(drink):0)+sideScore-total/100000;
    if(score>bestScore){best={main,drink,side,items,total};bestScore=score;}
  }
  return best;
}
