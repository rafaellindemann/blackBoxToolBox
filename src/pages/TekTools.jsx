import ConversorTek from "./ConversorTek";
import PagadorTek from "./PagadorTek";
import TradutorTek from "./TradutorTek";
export default function TekTools() {
  return <main className="tek-tools"><h1>Tek Tools</h1><div className="tek-tools-grid"><ConversorTek/><PagadorTek/><TradutorTek/></div></main>;
}
