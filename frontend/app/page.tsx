import { redirect } from "next/navigation";

// La page d'accueil est le tableau de bord apres connexion (4.2).
export default function Home() { redirect("/dashboard"); }
