import { useContext } from "react";
import { AppearanceContext } from "./AppearanceContext";

const useAppearance = () => useContext(AppearanceContext);

export default useAppearance;
