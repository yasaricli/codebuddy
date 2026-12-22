import { useEffect, useState } from "react";

// snow and santa hats from Dec 15 to Jan 6; decided in the browser, the page itself is static
const isHoliday = (d) => (d.getMonth() === 11 && d.getDate() >= 15) || (d.getMonth() === 0 && d.getDate() <= 6);

const useHoliday = () => {
  const [on, setOn] = useState(false);
  useEffect(() => setOn(isHoliday(new Date())), []);
  return on;
};

export default useHoliday;
