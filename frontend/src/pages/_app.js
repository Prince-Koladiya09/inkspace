import '../styles/globals.css';
import { AuthProvider } from '../utils/AuthContext';
import { ThemeProvider } from '../utils/ThemeContext';
import Navbar from '../components/Navbar';

export default function App({ Component, pageProps }) {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Navbar />
        <main style={{ minHeight: 'calc(100vh - 56px)', paddingBottom: '4rem' }}>
          <Component {...pageProps} />
        </main>
        <footer style={{
          borderTop: '1px solid var(--border)',
          padding: '1.5rem 0',
          textAlign: 'center',
          fontSize: '0.8rem',
          color: 'var(--text-3)',
        }}>
          © {new Date().getFullYear()} InkSpace — Built on microservices
        </footer>
      </AuthProvider>
    </ThemeProvider>
  );
}
