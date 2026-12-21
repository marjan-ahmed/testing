const root=document.documentElement,button=document.querySelector('#theme-toggle'),system=matchMedia('(prefers-color-scheme: dark)');
if(button){
 const isDark=()=>root.dataset.theme==='dark'||(root.dataset.theme!=='light'&&system.matches);
 function sync(){const dark=isDark();button.setAttribute('aria-pressed',String(dark));button.setAttribute('aria-label',dark?'Switch to light mode':'Switch to dark mode');}
 sync();button.addEventListener('click',()=>{root.dataset.theme=isDark()?'light':'dark';try{localStorage.setItem('eng-theme',root.dataset.theme)}catch{}sync();});system.addEventListener('change',sync);
}
