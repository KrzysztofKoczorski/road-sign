import { createContext, useContext, useEffect, useReducer, useState, type Dispatch, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { currentSession, inventoryReducer, seedState, type Action, type InventoryState } from './model';

const InventoryContext = createContext<{state: InventoryState; dispatch: Dispatch<Action>} | null>(null);
export function InventoryProvider({children}: {children: ReactNode}) {
  const [state, dispatch] = useReducer(inventoryReducer, undefined, () => seedState());
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const active = currentSession(state);
  useEffect(() => {
    const sub = AppState.addEventListener('change', next => setForeground(next === 'active'));
    setForeground(AppState.currentState === 'active');
    return () => sub.remove();
  }, []);
  const running = active?.status === 'active';
  const sessionId = active?.id;
  useEffect(() => {
    if (!running || !foreground) return;
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') dispatch({type:'tick', now: Date.now()});
    }, 1000);
    return () => clearInterval(timer);
  }, [running, foreground, sessionId]);
  return <InventoryContext.Provider value={{state, dispatch}}>{children}</InventoryContext.Provider>;
}
export function useInventory() {
  const context = useContext(InventoryContext);
  if (!context) throw new Error('InventoryProvider is required');
  return context;
}
