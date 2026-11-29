import { useEffect, useState } from 'react';
import axios from 'axios';
import { API_BASE } from '../config';
import type { Country } from '../types';

// Loads the countries for the country picker once. If the request fails the list stays empty and
// the error is logged, as before.
export function useCountries() {
  const [countries, setCountries] = useState<Country[]>([]);
  useEffect(() => {
    const fetchCountries = async () => {
      try {
        const res = await axios.get(`${API_BASE}/countries`);
        setCountries(res.data);
      } catch { console.error("Error loading countries"); }
    };
    fetchCountries();
  }, []);
  return countries;
}
