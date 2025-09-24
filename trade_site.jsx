// Trade Site — Real-time (React + Tailwind + Framer Motion + Firebase)
// Instructions:
// 1) Crie um projeto React (Vite ou Create React App). Exemplo com Vite:
//    npm create vite@latest trade-site -- --template react
//    cd trade-site
// 2) Instale dependências:
//    npm install firebase framer-motion lucide-react
//    e configure Tailwind seguindo a documentação do Tailwind + Vite/CRA.
// 3) Crie um arquivo .env.local na raiz com suas credenciais do Firebase:
//    VITE_FIREBASE_API_KEY=YOUR_API_KEY
//    VITE_FIREBASE_AUTH_DOMAIN=YOUR_AUTH_DOMAIN
//    VITE_FIREBASE_PROJECT_ID=YOUR_PROJECT_ID
//    VITE_FIREBASE_STORAGE_BUCKET=YOUR_STORAGE_BUCKET
//    VITE_FIREBASE_MESSAGING_SENDER_ID=YOUR_MESSAGING_SENDER_ID
//    VITE_FIREBASE_APP_ID=YOUR_APP_ID
// 4) Habilite Firestore no console do Firebase.
// 5) Cole este arquivo como src/App.jsx e rode: npm run dev

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Bell } from "lucide-react";
import {
  initializeApp
} from "firebase/app";
import {
  getFirestore,
  collection,
  addDoc,
  onSnapshot,
  serverTimestamp,
  query,
  orderBy
} from "firebase/firestore";

// Firebase init (pegar as variáveis de ambiente)
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

export default function App() {
  const [username, setUsername] = useState("");
  const [logged, setLogged] = useState(false);

  const [have, setHave] = useState("");
  const [want, setWant] = useState("");
  const [openForm, setOpenForm] = useState(false);

  const [trades, setTrades] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [showNotifs, setShowNotifs] = useState(false);

  // Inscrever em trades em tempo real
  useEffect(() => {
    const q = query(collection(db, "trades"), orderBy("createdAt", "desc"));
    const unsub = onSnapshot(q, (snapshot) => {
      const list = [];
      snapshot.forEach((doc) => list.push({ id: doc.id, ...doc.data() }));
      setTrades(list);
    });
    return () => unsub();
  }, []);

  // Inscrever em notificações (somente para o usuário logado)
  useEffect(() => {
    if (!username) return;
    const q = query(collection(db, "notifications"), orderBy("createdAt", "desc"));
    const unsub = onSnapshot(q, (snapshot) => {
      const list = [];
      snapshot.forEach((doc) => list.push({ id: doc.id, ...doc.data() }));
      // Filtra notificações relevantes para o usuário
      const mine = list.filter(n => n.to === username || n.to === "all");
      setNotifications(mine);
    });
    return () => unsub();
  }, [username]);

  const handleNewTrade = async () => {
    if (!have.trim() || !want.trim()) return;
    try {
      await addDoc(collection(db, "trades"), {
        user: username,
        have: have.trim(),
        want: want.trim(),
        createdAt: serverTimestamp(),
      });
      setHave("");
      setWant("");
      setOpenForm(false);
    } catch (e) {
      console.error("Erro ao enviar trade", e);
    }
  };

  const handleAccept = async (trade) => {
    // criar uma notificação direcionada ao criador da trade
    try {
      await addDoc(collection(db, "notifications"), {
        from: username,
        to: trade.user,
        message: `${username} aceitou sua trade`,
        tradeId: trade.id,
        createdAt: serverTimestamp(),
      });
    } catch (e) {
      console.error("Erro ao aceitar trade", e);
    }
  };

  // Excluir notificação (apenas UI local, pode ser extendido para remover do Firestore)
  const dismissNotification = async (id) => {
    try {
      // opcional: para excluir do Firestore você pode chamar deleteDoc
      setNotifications((s) => s.filter((n) => n.id !== id));
    } catch (e) {
      console.error(e);
    }
  };

  if (!logged) {
    return (
      <div className="h-screen flex flex-col justify-center items-center bg-yellow-50 text-gray-900">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <h1 className="text-3xl font-bold mb-4">Bem-vindo — digite seu usuário</h1>
          <input
            className="p-3 rounded-xl border focus:outline-none w-64"
            placeholder="Seu nome..."
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
          <button
            onClick={() => username.trim() && setLogged(true)}
            className="mt-4 px-6 py-2 rounded-2xl bg-yellow-300 shadow hover:bg-yellow-400 transition"
          >
            Entrar
          </button>
          <p className="mt-3 text-sm text-gray-600">Ao entrar, seu nome será mostrado nas trades que criar.</p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-yellow-50 text-gray-900 p-6 flex flex-col items-center">
      {/* Sininho de notificações */}
      <div className="absolute top-6 right-6">
        <button className="relative" onClick={() => setShowNotifs((s) => !s)}>
          <Bell className="w-8 h-8 text-yellow-600" />
          {notifications.length > 0 && (
            <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">
              {notifications.length}
            </span>
          )}
        </button>
        <AnimatePresence>
          {showNotifs && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="absolute right-0 mt-2 bg-white shadow-lg rounded-2xl p-3 w-72"
            >
              {notifications.length === 0 ? (
                <p className="text-sm text-gray-500">Sem notificações</p>
              ) : (
                notifications.map((n) => (
                  <div key={n.id} className="py-2 border-b last:border-b-0">
                    <p className="text-sm font-medium">{n.message}</p>
                    <p className="text-xs text-gray-500">de {n.from}</p>
                    <div className="mt-1 flex gap-2">
                      <button
                        className="text-xs px-2 py-1 rounded bg-yellow-100"
                        onClick={() => dismissNotification(n.id)}
                      >
                        Fechar
                      </button>
                    </div>
                  </div>
                ))
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Botão central */}
      <motion.button
        whileTap={{ scale: 0.98 }}
        className="mt-20 px-8 py-4 rounded-3xl bg-yellow-300 shadow-lg hover:bg-yellow-400 transition text-lg font-bold"
        onClick={() => setOpenForm(true)}
      >
        Fazer trades!
      </motion.button>

      {/* Formulario para nova trade */}
      <AnimatePresence>
        {openForm && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="mt-6 p-6 bg-white shadow rounded-2xl w-80 flex flex-col gap-3"
          >
            <input
              placeholder="O que você tem?"
              className="p-2 border rounded-xl"
              value={have}
              onChange={(e) => setHave(e.target.value)}
            />
            <input
              placeholder="O que deseja?"
              className="p-2 border rounded-xl"
              value={want}
              onChange={(e) => setWant(e.target.value)}
            />
            <div className="flex gap-2">
              <button
                onClick={handleNewTrade}
                className="flex-1 px-4 py-2 bg-yellow-300 rounded-xl hover:bg-yellow-400"
              >
                Enviar trade
              </button>
              <button
                onClick={() => setOpenForm(false)}
                className="px-4 py-2 rounded-xl border"
              >
                Cancelar
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Lista de trades (em tempo real) */}
      <div className="mt-10 w-full max-w-md flex flex-col gap-4">
        {trades.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-4 bg-white shadow rounded-2xl"
          >
            <div className="flex justify-between items-start">
              <div>
                <p className="font-semibold">{t.user} oferece:</p>
                <p className="text-sm">Tem: {t.have}</p>
                <p className="text-sm">Quer: {t.want}</p>
              </div>
              <div className="flex flex-col items-end gap-2">
                <button
                  onClick={() => handleAccept(t)}
                  className="px-3 py-1 bg-green-300 rounded-2xl hover:bg-green-400 text-sm"
                >
                  Quero!
                </button>
                <p className="text-xs text-gray-400">{t.user === username ? "Você" : t.user}</p>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      <footer className="mt-10 text-xs text-gray-500">Conectado como <span className="font-medium">{username}</span></footer>
    </div>
  );
}
