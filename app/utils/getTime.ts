import { showToast } from "~/composables/useToast";
import { IconSpaCandle } from "~/utils/icons";

const pad = (n: number) => String(n).padStart(2, "0");
const weekdays = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];

// 时钟
export const getCurrentTime = () => {
  const time = new Date();
  return {
    year: time.getFullYear(),
    month: pad(time.getMonth() + 1),
    day: pad(time.getDate()),
    hour: pad(time.getHours()),
    minute: pad(time.getMinutes()),
    second: pad(time.getSeconds()),
    weekday: weekdays[time.getDay()] ?? "",
  };
};

// 时光胶囊（统一按“已实际度过时间”计算，避免周一/月初刚过 1 分钟即显示已度过 1 天）
export const getTimeCapsule = () => {
  const now = new Date();
  const todayStartDate = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const todayPassHours = (now.getTime() - todayStartDate) / 1000 / 60 / 60;
  const todayPassHoursPercent = (todayPassHours / 24) * 100;

  // 周进度（周一为第 1 天）
  const weekDay = now.getDay() || 7;
  const weekElapsedDays = weekDay - 1;
  const weekDayPassPercent = ((weekElapsedDays + todayPassHours / 24) / 7) * 100;

  // 月进度
  const year = now.getFullYear();
  const date = now.getDate();
  const month = now.getMonth() + 1;
  const monthAll = new Date(year, month, 0).getDate();
  const monthElapsedDays = date - 1;
  const monthPassPercent = ((monthElapsedDays + todayPassHours / 24) / monthAll) * 100;

  // 年进度
  const yearStartDate = new Date(year, 0, 1).getTime();
  const yearEndDate = new Date(year + 1, 0, 1).getTime();
  const yearPassHours = (now.getTime() - yearStartDate) / 1000 / 60 / 60;
  const yearTotalHours = (yearEndDate - yearStartDate) / 1000 / 60 / 60;
  const yearPassPercent = (yearPassHours / yearTotalHours) * 100;

  return {
    day: {
      elapsed: Math.floor(todayPassHours),
      pass: Math.floor(todayPassHoursPercent),
    },
    week: {
      elapsed: weekElapsedDays,
      pass: Math.floor(weekDayPassPercent),
    },
    month: {
      elapsed: monthElapsedDays,
      pass: Math.floor(monthPassPercent),
    },
    year: {
      elapsed: month - 1,
      pass: Math.floor(yearPassPercent),
    },
  };
};

// 欢迎提示
export const helloInit = () => {
  const hour = new Date().getHours();
  let hello: string;
  if (hour < 6) {
    hello = "凌晨好";
  } else if (hour < 9) {
    hello = "早上好";
  } else if (hour < 12) {
    hello = "上午好";
  } else if (hour < 14) {
    hello = "中午好";
  } else if (hour < 17) {
    hello = "下午好";
  } else if (hour < 19) {
    hello = "傍晚好";
  } else if (hour < 22) {
    hello = "晚上好";
  } else {
    hello = "夜深了";
  }
  showToast({
    strong: hello,
    message: " 欢迎来到我的主页",
  });
};

// 默哀模式（清明节按 2000–2099 年公历精确日期计算，4 月 4 日或 5 日）
const getQingmingDay = (year: number) => {
  const y = year % 100;
  return Math.floor(y * 0.2422 + 4.81) - Math.floor(y / 4);
};
const fixedAnniversaries: Record<string, string> = {
  "5.12": "汶川大地震纪念日",
  "7.7": "中国人民抗日战争纪念日",
  "9.18": "九·一八事变纪念日",
  "12.13": "南京大屠杀死难者国家公祭日",
};
export const checkDays = () => {
  const myDate = new Date();
  const mon = myDate.getMonth() + 1;
  const date = myDate.getDate();
  const label =
    mon === 4 && date === getQingmingDay(myDate.getFullYear())
      ? "清明节"
      : fixedAnniversaries[`${mon}.${date}`];
  if (label && !document.getElementById("mourning-mode")) {
    const gray = document.createElement("style");
    gray.id = "mourning-mode";
    gray.textContent = "html{filter: grayscale(100%)}";
    document.head.appendChild(gray);
    showToast({
      message: `今天是${label}`,
      duration: 14000,
      icon: IconSpaCandle,
    });
  }
};

// 建站日期统计（按真实日历计算）
export const siteDateStatistics = (startDate: Date) => {
  const now = new Date();
  let years = now.getFullYear() - startDate.getFullYear();
  let months = now.getMonth() - startDate.getMonth();
  let days = now.getDate() - startDate.getDate();
  if (days < 0) {
    months -= 1;
    // 上个月的天数
    days += new Date(now.getFullYear(), now.getMonth(), 0).getDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  if (years > 0) return `本站已经苟活了 ${years} 年 ${months} 月 ${days} 天`;
  if (months > 0) return `本站已经苟活了 ${months} 月 ${days} 天`;
  return `本站已经苟活了 ${days} 天`;
};
