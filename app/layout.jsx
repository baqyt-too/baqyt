import './portal.css';
export const metadata={title:'«Бақыт» балабақшасы',description:'Ақтөбе қаласындағы «Бақыт» балабақшасының ата-аналарға арналған порталы',icons:{icon:'/assets/logo.svg'}};
export default function Layout({children}){
  return <html lang="kk"><head><link rel="stylesheet" href="/css/style.css"/></head><body>{children}</body></html>;
}
