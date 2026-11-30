import { NavLink, Link } from "react-router-dom"
import { useState, useContext } from "react"
import { GlobalContext } from "../contexts/GlobalContext";
import './Navbar.css'
import Logo from "./Logo";
import { FaCog } from "react-icons/fa";

function Navbar() {
    const {
      tekValue,
      setTekValue,
      cotacoes,
      setCotacoes,
      visiveis,
      toggleVisibilidade,
      resetarTudo,
    } = useContext(GlobalContext);
    const [modalAberto, setModalAberto] = useState(false);
    const [menu, setMenu] = useState(false);
  return (
    <nav className="navbar">
        <Link to="/" className="bbtb-brand"><Logo /> <span>Black Box Toolbox</span></Link>
        <button className="bbtb-menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>Menu ☰</button>
        <div className={`links-container ${menu ? "is-open" : ""}`}>
          {[["/", "Status Mix"], ["/color-tracker", "Color Tracker"], ["/decaytimers", "Decay Timers"], ["/tekgrams", "Tekgrams"], ["/dinonamegenerator", "Dino Names"], ["/tektools", "Tek Tools"], ["/timers", "Timers"]].map(([path, label]) => <NavLink end={path === "/"} key={path} to={path} onClick={() => setMenu(false)} className="linkNavbar">{label}</NavLink>)}
         <button onClick={() => setModalAberto(true)} className="btn-config">
           <FaCog />
         </button>
        </div>
        {modalAberto && (
          <div className="modal-config">
            <div className="modal-content">
              <h2>Escolha os itens visíveis</h2>
              <div className="item-grid">
                {cotacoes.map((item) => (
                  <button
                    key={item.nome}
                    onClick={() => toggleVisibilidade(item.nome)}
                    className={visiveis[item.nome] ? "ativo" : "inativo"}
                  >
                    {visiveis[item.nome] ? item.nome : <s>{item.nome}</s>}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
                <button onClick={resetarTudo} className="btn-fechar">Resetar Tudo</button>
                <button onClick={() => setModalAberto(false)} className="btn-fechar">Fechar</button>
              </div>
            </div>
          </div>
        )}
    </nav>
  )
}

export default Navbar



