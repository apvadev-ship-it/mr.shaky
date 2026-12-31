"use client";
import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Check, RotateCcw, ShoppingBag, Sparkles } from 'lucide-react';
import { quizQuestions, recommendCombo, type QuizAnswers } from '@/lib/plate-quiz';
import { money, products } from '@/lib/demo-data';
import { useShaky } from '@/components/shaky-store';
import { ProductCard } from '@/app/ui';
import { toast } from 'sonner';

export default function PlateQuiz(){
  const [step,setStep]=useState(0),[answers,setAnswers]=useState<Partial<QuizAnswers>>({}),[done,setDone]=useState(false),[added,setAdded]=useState(false);
  const {add,setProductId,favorites,compare,toggleFavorite,toggleCompare}=useShaky();
  const q=quizQuestions[step];
  const combo=done?recommendCombo(answers as QuizAnswers):null;
  const preview=products.find(p=>p.id===(answers.diet==='plant'||answers.diet==='vegetarian'?'veggie':answers.format==='wrap'?'wrap':'pollo'))!;
  const reset=()=>{setStep(0);setAnswers({});setDone(false);setAdded(false)};
  return <main className="plate-quiz">
    <header className="page-title shell"><Link href="/" className="sect-back"><ArrowLeft size={17}/>Volver al inicio</Link><h1>ENCUENTRA<br/><em>TU PLATO</em></h1><p>Tu rutina. Tus gustos. Tu presupuesto.</p></header>
    <section className="menu-light quiz-light"><span className="menu-drip" aria-hidden="true"/><div className="shell menu-light-main quiz-shell">
      {!done?<div className="quiz-layout">
        <aside className="quiz-editorial"><div className="quiz-editorial-photo"><img src={preview.image} alt={preview.name}/><span>COMIDA REAL. A TU MEDIDA.</span></div><div><span className="quiz-kicker">ASÍ DE FÁCIL</span><h2>Tu próximo<br/>favorito empieza aquí.</h2><p>Cuéntanos cómo fue tu día. Nosotros encontramos una opción del menú que se ajuste a ti.</p><span className="quiz-editorial-foot"><Sparkles size={16}/> Siempre una opción para tu presupuesto</span></div></aside>
        <section className="quiz-card" aria-label="Preguntas del quiz">
          <div className="quiz-progress-head"><span>QUIZ SHAKY</span><b>{String(step+1).padStart(2,'0')} / {String(quizQuestions.length).padStart(2,'0')}</b></div>
          <progress value={step+1} max={quizQuestions.length} aria-label="Avance del quiz"/>
          <h2>{q.title}</h2><p>{q.copy}</p>
          <div className="quiz-options" role="radiogroup" aria-label={q.title}>{q.options.map(([value,label],i)=><button type="button" role="radio" aria-checked={answers[q.key]===value} className={answers[q.key]===value?'chosen':''} key={value} onClick={()=>setAnswers(a=>({...a,[q.key]:value}))}><span className="quiz-option-number" aria-hidden="true">{String(i+1).padStart(2,'0')}</span><span>{label}</span><i>{answers[q.key]===value&&<Check size={17}/>}</i></button>)}</div>
          <div className="quiz-actions"><button className="outline" disabled={step===0} onClick={()=>setStep(n=>n-1)}><ArrowLeft size={17}/>Atrás</button><button className="yellow" disabled={!answers[q.key]} onClick={()=>step===quizQuestions.length-1?setDone(true):setStep(n=>n+1)}>{step===quizQuestions.length-1?'Ver mi recomendación':'Siguiente'}<ArrowRight size={17}/></button></div>
        </section>
      </div>:<section className="quiz-results" aria-live="polite">
        <div className="quiz-result-heading"><div><span className="quiz-kicker">HECHO PARA TU DÍA</span><h2>Esto va contigo.</h2><p>{combo&&combo.items.length===3?'Tu plato, bebida y acompañamiento, dentro de tu presupuesto.':'Una selección que cuida tus gustos y tu presupuesto.'}</p></div><span className="quiz-budget-badge"><Check size={18}/> Dentro de tu presupuesto</span></div>
        {combo?<><div className="quiz-summary">{[quizQuestions[0],quizQuestions[3],quizQuestions[5],quizQuestions[8]].map(question=><span key={question.key}>{question.options.find(o=>o[0]===answers[question.key])?.[1]}</span>)}</div>
          {combo.items.length<3&&<p className="quiz-budget-note">{combo.drink?'Tu plato y tu bebida caben en este presupuesto.':combo.side?'Tu plato y tu acompañamiento caben en este presupuesto.':'Tu plato cabe en este presupuesto.'} Dejamos los extras fuera para respetar el límite que elegiste.</p>}
          <div className="quiz-result-layout"><div className="quiz-combo">{combo.items.map(p=><div key={p.id} className="quiz-product"><span className="quiz-product-label">{p.id===combo.main.id?'TU PLATO':p.id===combo.drink?.id?'TU BEBIDA':'TU ACOMPAÑAMIENTO'}</span><ProductCard p={p} favorite={favorites.includes(p.id)} compared={compare.includes(p.id)} onFavorite={()=>toggleFavorite(p.id)} onCompare={()=>toggleCompare(p.id)} onAdd={()=>add(p.id)} onDetail={()=>setProductId(p.id)}/></div>)}</div>
          <aside className="quiz-order"><span className="quiz-kicker">TU SELECCIÓN</span><h3>Listo para disfrutar.</h3><div className="quiz-order-items">{combo.items.map(p=><div key={p.id}><span>{p.name}</span><b>{money(p.price)}</b></div>)}</div><div className="quiz-total"><span>Total</span><strong>{money(combo.total)}</strong></div><button className="yellow full" disabled={added} onClick={()=>{combo.items.forEach(p=>add(p.id));setAdded(true);toast.success('Tu selección está en el carrito',{id:'cart-add',description:`${combo.items.length} productos · ${money(combo.total)}`})}}>{added?<Check size={18}/>:<ShoppingBag size={18}/>} {added?'Selección agregada':'Agregar mi selección'}</button>{added&&<Link className="outline full" href="/checkout">Ir a mi pedido <ArrowRight size={17}/></Link>}<p>Revisa ingredientes y alérgenos en la ficha de cada producto.</p></aside></div>
        </>:<p>Completa tus respuestas para encontrar tu plato.</p>}
        <div className="quiz-actions"><button className="outline" onClick={()=>{setDone(false);setAdded(false)}}><ArrowLeft size={17}/>Editar respuestas</button><button className="outline" onClick={reset}><RotateCcw size={17}/>Repetir quiz</button></div>
      </section>}
    </div></section>
  </main>;
}
