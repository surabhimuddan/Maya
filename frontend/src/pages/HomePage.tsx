import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { ArrowDown, ArrowRight, ArrowUp, BookOpen, RotateCcw, Sparkles } from "lucide-react";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useAuth } from "../auth/AuthContext";
import "../styles/home.css";

const guide = [
  ["Choose a topic", "Start with stacks, recursion or binary search. Choose a short set of four, six or eight questions."],
  ["Make your prediction", "Answer each question, then say how sure you are before seeing the result. Pick practice for immediate feedback or a diagnostic for a report at the end."],
  ["Read the gap", "Compare your confidence with your accuracy. Look closely at answers you felt sure about but missed. Try targeted practice, then return for a delayed check."],
];

function Sample() {
  const [answer, choose] = useState("");
  const [confidence, rate] = useState(60);
  const [shown, reveal] = useState(false);
  const correct = answer === "C";
  return <div className="sample">
    <h3>You push A, B, then C onto a stack. Which comes off first?</h3>
    <fieldset disabled={shown}><legend className="sr-only">Choose an answer</legend>
      {["A","B","C"].map(x => <button type="button" key={x} aria-pressed={x===answer} onClick={()=>choose(x)}>{x}</button>)}
    </fieldset>
    <label htmlFor="certainty">How sure are you? <strong>{confidence}%</strong></label>
    <input id="certainty" type="range" min="0" max="100" step="5" disabled={shown} value={confidence} onChange={e=>rate(+e.target.value)} />
    <div aria-live="polite">{shown && <p><strong>{correct ? "Correct!" : "C comes off first."}</strong> A stack removes the last item added. {correct ? confidence < 50 ? "You got it even with low confidence. Try another stack question to check your reasoning." : "Try tracing the next two pops to check your reasoning." : confidence >= 75 ? "You felt confident here. Review last-in, first-out before the next question." : "Try drawing the stack from bottom to top."}</p>}</div>
    <button className="gold" disabled={!answer} onClick={()=>{if(shown){choose("");rate(60)}reveal(!shown)}}>{shown ? <>Try again <RotateCcw size={17}/></> : <>Check answer <ArrowRight size={18}/></>}</button>
  </div>;
}

export function HomePage() {
  useDocumentTitle("");
  const { user, mode } = useAuth();
  const root = useRef<HTMLDivElement>(null);
  const destination = user ? "/dashboard" : mode === "supabase" ? "/register" : "/login";
  useEffect(()=>{
    const page=root.current!;
    if (!window.location.hash) window.scrollTo({top:0,behavior:"instant"});
    const reduce=window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame=0;
    const paint=()=>{
      frame=0;
      const y=reduce.matches ? 0 : Math.min(window.innerHeight,window.scrollY);
      page.style.setProperty("--drift",y*.19+"px");
      page.style.setProperty("--slide",y*.085+"px");
      page.style.setProperty("--progress",String(window.scrollY/Math.max(1,page.scrollHeight-window.innerHeight)));
    };
    const move=()=>{if(!frame)frame=requestAnimationFrame(paint)};
    const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
      if(entry.isIntersecting)entry.target.classList.add("arrived");
    }),{threshold:.12});
    page.querySelectorAll(".reveal").forEach(el=>observer.observe(el));
    window.addEventListener("scroll",move,{passive:true});
    window.addEventListener("resize",move);
    reduce.addEventListener("change",move);
    paint();
    return ()=>{observer.disconnect();cancelAnimationFrame(frame);window.removeEventListener("scroll",move);window.removeEventListener("resize",move);reduce.removeEventListener("change",move)};
  },[]);
  return <div className="atlas" ref={root} id="top">
    <div className="reading" aria-hidden="true"/>
    <header><a href="#top" className="signature"><BookOpen size={26}/>Illusion</a>
      <nav aria-label="Homepage"><a href="#guide">How it works</a><a href="#try">Try a question</a></nav>
      <Link className="login" to={user?"/dashboard":"/login"}>{user?"Dashboard":"Sign in"} <ArrowRight size={16}/></Link>
    </header>
    <main>
      <section className="sky" aria-label="About Illusion">
        <div className="cloud west"/><div className="cloud east"/>
        <div className="intro">
          <div className="ornament" aria-hidden="true">&#10022; <span>&#9790;</span> &#10022;</div>
          <h1>Illusion</h1>
          <h2>How well do you know what you know?</h2>
          <p>Take a short quiz, rate your confidence and discover which concepts deserve another look.</p>
          <Link className="gold" to={destination}>{user?"Open dashboard":"Get started"} <ArrowRight size={19}/></Link>
        </div>
        <a href="#guide" className="scroll">Explore <ArrowDown size={17}/></a>
      </section>
      <section id="guide" className="guide">
        <div className="arch reveal"><img alt="A winding staircase among warmly lit bookshelves in a tree" src="/atlas/7.webp" loading="lazy"/></div>
        <div><h2>How it works</h2>
          {guide.map(([title,copy],i)=><article className="reveal" key={title}><span aria-hidden="true">{["I","II","III"][i]}</span><div><h3>{title}</h3><p>{copy}</p></div></article>)}
          <a href="#try">Try a question <ArrowDown size={18}/></a>
        </div>
      </section>
      <section id="try" className="trial">
        <div className="reveal"><Sparkles aria-hidden="true" size={32}/><h2>Trust your instinct?</h2><p>Try one question and rate your confidence. Your answer stays on this page.</p></div>
        <Sample/>
      </section>
      <section className="ending"><div className="bloom" aria-hidden="true"/><div className="bloom second" aria-hidden="true"/>
        <h2 className="reveal">Find your next topic.</h2>
        <Link to={user?"/assessments/new":destination} className="gold">Start learning <ArrowRight size={18}/></Link>
      </section>
    </main>
    <footer><span>Illusion</span><a href="#top">Back to top <ArrowUp size={15}/></a></footer>
  </div>;
}
