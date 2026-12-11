import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
// Keep the offline edition and the served portal on the same cabinet modules.
const shell=readFileSync(resolve(process.cwd(),'index.html'),'utf8');
const scripts=Array.from(shell.matchAll(/<script src="([^"]+)"><\/script>/g),m=>m[1]);
function AccessibilityBar(){
  return <div className="topbar"><div className="wrap topbar-in"><span id="tb-address" className="tb-item"/><span id="tb-phone" className="tb-item"/><div className="tb-tools">
    <button className="tb-btn" id="font-dec" aria-label="Қаріпті кішірейту">A−</button><button className="tb-btn" id="font-inc" aria-label="Қаріпті үлкейту">A+</button><button className="tb-btn" id="lowvision" aria-pressed="false"/>
    <div className="lang" role="group" aria-label="Тіл / Язык"><button data-lang="kk">ҚАЗ</button><button data-lang="ru">РУС</button></div></div></div></div>;
}
function Header(){
  return <header className="header"><div className="wrap header-in"><a href="#/" className="brand" id="brand"/><form className="search" id="search-form" role="search"><input type="search" id="search-input" autoComplete="off" aria-label="Іздеу / Поиск"/><button type="submit" aria-label="Іздеу / Поиск">🔍</button></form><a href="#/cabinet" className="btn btn-sm btn-primary" id="cab-link"/><button className="burger" id="burger" aria-label="Мәзір / Меню" aria-expanded="false"><span/><span/><span/></button></div><nav className="nav" id="nav" aria-label="Мәзір / Меню"/></header>;
}
export default function Portal(){
  return <><a className="skip" href="#main">Негізгі мазмұнға өту</a><AccessibilityBar/><Header/><main className="min-w-0" id="main" tabIndex="-1"/><footer className="footer"><div className="ornament-band"/><div className="wrap footer-in" id="footer"/></footer><div id="modal-root"/><div id="toasts" aria-live="polite"/>{scripts.map(src=><script key={src} src={'/'+src} defer/>)}</>;
}
