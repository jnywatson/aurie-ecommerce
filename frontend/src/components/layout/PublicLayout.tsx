import { Outlet } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { Navbar } from './Navbar';
import { Footer } from './Footer';
import { CartDrawer } from './CartDrawer';
import { WhatsAppFloat } from './WhatsAppFloat';
import { useCart } from '../../context/CartContext';

export function PublicLayout() {
  const { toastMessage } = useCart();

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF8F3] text-[#18221D]">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <CartDrawer />
      <WhatsAppFloat />

      {toastMessage && (
        <div
          role="status"
          className="fixed top-24 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-[#143628] text-[#F6F0E6] text-xs font-medium shadow-xl border border-[#C6A45B]/50 animate-fade-up"
        >
          <CheckCircle2 className="w-4 h-4 text-[#C6A45B]" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
