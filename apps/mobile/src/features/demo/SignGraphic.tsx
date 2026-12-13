import Svg, { Circle, Polygon, Rect, Path, Text as SvgText } from 'react-native-svg';
export function SignGraphic({code, value = 50, size = 56}: {code: string; value?: number; size?: number}) {
  return <Svg width={size} height={size} viewBox="0 0 100 100">
    {code === 'A-7' ? <Polygon points="6,8 94,8 50,93" fill="#FACC15" stroke="#DC2626" strokeWidth="8" strokeLinejoin="round" />
    : code === 'B-20' ? <><Polygon points="30,5 70,5 95,30 95,70 70,95 30,95 5,70 5,30" fill="#DC2626" stroke="white" strokeWidth="3" /><SvgText x="50" y="58" fill="white" fontSize="27" fontWeight="bold" textAnchor="middle">STOP</SvgText></>
    : code === 'B-33' ? <><Circle cx="50" cy="50" r="44" fill="white" stroke="#DC2626" strokeWidth="10"/><SvgText x="50" y="65" fill="#111827" fontSize="43" fontWeight="bold" textAnchor="middle">{value}</SvgText></>
    : code === 'D-1' ? <><Polygon points="50,4 96,50 50,96 4,50" fill="white" stroke="#111827" strokeWidth="2"/><Polygon points="50,14 86,50 50,86 14,50" fill="#FACC15" stroke="#111827" strokeWidth="2"/></>
    : code === 'C-2' ? <><Circle cx="50" cy="50" r="45" fill="#2563EB" stroke="white" strokeWidth="3"/><Path d="M37 78 V45 H63 V29 L84 50 L63 71 V57 H49 V78 Z" fill="white"/></>
    : code === 'D-6' ? <><Rect x="5" y="5" width="90" height="90" rx="4" fill="#2563EB"/><Polygon points="50,12 90,83 10,83" fill="white"/><Circle cx="50" cy="34" r="6" fill="#111827"/><Path d="M50 41 L44 58 L31 69 M46 52 L59 59 L66 72 M48 45 L64 47 M47 46 L36 53" stroke="#111827" strokeWidth="5" strokeLinecap="round" fill="none"/><Path d="M24 77 H76" stroke="#111827" strokeWidth="4" strokeDasharray="7 5"/></>
    : <><Polygon points="50,7 95,90 5,90" fill="#FACC15" stroke="#DC2626" strokeWidth="7" strokeLinejoin="round"/><Circle cx="42" cy="40" r="5" fill="#111827"/><Circle cx="59" cy="48" r="4" fill="#111827"/><Path d="M42 46 L37 61 L28 72 M38 59 L48 73 M42 49 L55 57 M59 53 L56 65 L50 75 M56 64 L65 75 M59 55 L69 59" stroke="#111827" strokeWidth="4" strokeLinecap="round" fill="none"/></>}
  </Svg>;
}
