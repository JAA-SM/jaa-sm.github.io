import { useState, useEffect, useCallback } from 'react';
import {
  loadCatalog,
  searchCatalogItems,
  findExactByCode,
} from '../services/catalogService';

export function useCatalog() {
  const [catalog, setCatalog] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    loadCatalog().then((items) => {
      if (!active) return;
      setCatalog(items);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const search = useCallback(
    (query, limit = 18) => searchCatalogItems(catalog, query, limit),
    [catalog]
  );

  const findByCode = useCallback(
    (code) => findExactByCode(catalog, code),
    [catalog]
  );

  return {
    catalog,
    loading,
    totalCount: catalog.length,
    search,
    findByCode,
  };
}
