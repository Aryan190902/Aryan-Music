import { createContext, useContext, useEffect, useState } from 'react';
import { toast } from 'sonner';

const CartContext = createContext(null);

function readCart() {
  try {
    return JSON.parse(localStorage.getItem('cartData')) ?? [];
  } catch {
    return [];
  }
}

function CartProvider({ children }) {
  const [cartData, setCartData] = useState(readCart);

  useEffect(() => {
    localStorage.setItem('cartData', JSON.stringify(cartData));
  }, [cartData]);

  const addToCart = (item) => {
    const exists = cartData.some((entry) => entry._id === item._id);
    setCartData((current) =>
      current.some((entry) => entry._id === item._id)
        ? current.map((entry) => (entry._id === item._id ? { ...entry, quantity: entry.quantity + 1 } : entry))
        : [...current, { ...item, quantity: 1 }]
    );
    toast.success(exists ? `${item.name}: quantity updated` : `${item.name} added to the cart`);
  };

  const setQuantity = (id, quantity) =>
    setCartData((current) => current.map((entry) => (entry._id === id ? { ...entry, quantity } : entry)));

  const removeFromCart = (id) => setCartData((current) => current.filter((entry) => entry._id !== id));

  const count = cartData.reduce((sum, entry) => sum + entry.quantity, 0);
  const total = cartData.reduce((sum, entry) => sum + entry.Price * entry.quantity, 0);

  return (
    <CartContext.Provider value={{ cartData, count, total, addToCart, setQuantity, removeFromCart }}>
      {children}
    </CartContext.Provider>
  );
}

const useCart = () => useContext(CartContext);

export { CartProvider, useCart };
