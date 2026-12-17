import {
  createContext,
  useContext,
  useEffect,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react';

import { loadStoredTours, saveStoredTours } from '@/utils/storage';
import { INITIAL_TOURS, type Tour } from '@/utils/tour';

type ToursContextValue = {
  tours: Tour[];
  setTours: Dispatch<SetStateAction<Tour[]>>;
};

const ToursContext = createContext<ToursContextValue | null>(null);

export function ToursProvider({ children }: { children: ReactNode }) {
  const [tours, setTours] = useState<Tour[]>(INITIAL_TOURS);
  const [loaded, setLoaded] = useState(false);

  // Beim Start die gespeicherten Touren laden.
  useEffect(() => {
    void loadStoredTours().then((stored) => {
      setTours(stored);
      setLoaded(true);
    });
  }, []);

  // Jede Änderung lokal sichern, damit sie einen Neustart übersteht.
  useEffect(() => {
    if (loaded) {
      void saveStoredTours(tours);
    }
  }, [tours, loaded]);

  return <ToursContext.Provider value={{ tours, setTours }}>{children}</ToursContext.Provider>;
}

export function useTours(): ToursContextValue {
  const value = useContext(ToursContext);
  if (!value) {
    throw new Error('useTours braucht den ToursProvider.');
  }
  return value;
}
