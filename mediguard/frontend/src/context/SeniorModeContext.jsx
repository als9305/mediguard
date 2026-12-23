import React, { createContext, useContext, useState, useEffect } from "react";

const SeniorModeContext = createContext();

export const SeniorModeProvider = ({ children }) => {
  const [seniorMode, setSeniorMode] = useState(() => {
    const saved = localStorage.getItem("mediguard_senior_mode");
    return saved !== null ? JSON.parse(saved) : true;
  });

  useEffect(() => {
    localStorage.setItem("mediguard_senior_mode", JSON.stringify(seniorMode));
    if (seniorMode) {
      document.body.classList.add("senior-mode");
    } else {
      document.body.classList.remove("senior-mode");
    }
  }, [seniorMode]);

  const toggleSeniorMode = () => setSeniorMode(prev => !prev);

  return (
    <SeniorModeContext.Provider value={{ seniorMode, setSeniorMode, toggleSeniorMode }}>
      {children}
    </SeniorModeContext.Provider>
  );
};

export const useSeniorMode = () => useContext(SeniorModeContext);
