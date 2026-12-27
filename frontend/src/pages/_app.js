import '@fontsource-variable/dm-sans/wght.css';
import '@fontsource-variable/newsreader/wght.css';
import '@fontsource-variable/newsreader/wght-italic.css';
import '../styles/globals.css';
import { AuthProvider } from '../utils/AuthContext';
import { ThemeProvider } from '../utils/ThemeContext';
import Navbar, { Brand } from '../components/Navbar';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { ArrowUp } from 'lucide-react';

export default function App({ Component, pageProps }) {
  const router = useRouter();
  return <ThemeProvider><AuthProvider>
    <Head><title>InkSpace — Independent writing</title><link rel="icon" href="/ink.svg"/></Head>
    <a className="skip" href="#content">Skip to content</a>
    <Navbar/>
    <div className="shell" id="content" key={router.asPath.split('?')[0]}>
      <Component {...pageProps}/>
    </div>
    <footer><div className="wrap row">
      <Brand/><span>© {new Date().getFullYear()} InkSpace</span>
      <Link href="/search">Explore</Link>
      <button className="icon" aria-label="Back to top" onClick={()=>window.scrollTo({top:0})}><ArrowUp/></button>
    </div></footer>
  </AuthProvider></ThemeProvider>;
}
