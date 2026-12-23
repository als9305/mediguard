import React, { createContext, useContext, useState, useEffect } from "react";
import { api } from "../services/api";

const DemoContext = createContext();

export const DemoProvider = ({ children }) => {
  const [refreshKey, setRefreshKey] = useState(0);
  const [isSimulating, setIsSimulating] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);
  const [developerMode, setDeveloperModeState] = useState(() => {
    return localStorage.getItem("mediguard_dev_mode") === "true";
  });

  const setDeveloperMode = (val) => {
    setDeveloperModeState(val);
    localStorage.setItem("mediguard_dev_mode", val ? "true" : "false");
  };

  const triggerRefresh = () => setRefreshKey(prev => prev + 1);

  const showToast = (msg, duration = 4000) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), duration);
  };

  const simulate = async (action) => {
    setIsSimulating(true);
    try {
      const res = await api.simulateDemo(action);
      showToast(res.message);
      triggerRefresh();
    } catch (e) {
      showToast("Simulation failed: " + e.message);
    } finally {
      setIsSimulating(false);
    }
  };

  const resetAll = async () => {
    setIsSimulating(true);
    try {
      const res = await api.resetDemo();
      showToast(res.message);
      triggerRefresh();
    } catch (e) {
      showToast("Reset failed: " + e.message);
    } finally {
      setIsSimulating(false);
    }
  };

  return (
    <DemoContext.Provider value={{
      refreshKey,
      triggerRefresh,
      simulate,
      resetAll,
      isSimulating,
      toastMessage,
      developerMode,
      setDeveloperMode
    }}>
      {children}
    </DemoContext.Provider>
  );
};

export const useDemo = () => useContext(DemoContext);
