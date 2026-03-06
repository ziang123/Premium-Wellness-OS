const state = {
  stats: [],
  notifications: [],
  selectedCheckinUserId: null,
  selectedPlannerUserId: null,
  selectedMood: '💪',
  chartDays: 30,
  charts: {},
  revealObserver: null,
};

const themeColors = {
  mint: {
    solid: '#3ecf9c',
    deep: '#169c77',
    soft: 'rgba(62, 207, 156, 0.2)',
    tint: 'rgba(227, 250, 242, 0.9)',
    wash: 'rgba(166, 239, 212, 0.44)',
    ink: '#176452',
  },
  peach: {
    solid: '#ff856f',
    deep: '#ea614f',
    soft: 'rgba(255, 133, 111, 0.2)',
    tint: 'rgba(255, 236, 232, 0.92)',
    wash: 'rgba(255, 200, 188, 0.42)',
    ink: '#8c3f35',
  },
  sky: {
    solid: '#6aa8ff',
    deep: '#327bf6',
    soft: 'rgba(106, 168, 255, 0.2)',
    tint: 'rgba(232, 241, 255, 0.92)',
    wash: 'rgba(186, 216, 255, 0.44)',
    ink: '#2d4f97',
  },
  violet: {
    solid: '#a487ff',
    deep: '#7456f3',
    soft: 'rgba(164, 135, 255, 0.2)',
    tint: 'rgba(240, 235, 255, 0.92)',
    wash: 'rgba(211, 196, 255, 0.44)',
    ink: '#5741a6',
  },
};

const themeIcons = {
  light: `
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="4.2"></circle>
      <path d="M12 2.8v2.3M12 18.9v2.3M5.5 5.5l1.6 1.6M16.9 16.9l1.6 1.6M2.8 12h2.3M18.9 12h2.3M5.5 18.5l1.6-1.6M16.9 7.1l1.6-1.6"></path>
    </svg>
  `,
  dark: `
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M19 14.8A7.8 7.8 0 1 1 9.2 5 6.3 6.3 0 0 0 19 14.8Z"></path>
    </svg>
  `,
};

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const supportsFinePointer = window.matchMedia('(pointer:fine)').matches;

const API = {
  async get(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`GET ${url} failed`);
    return response.json();
  },
  async send(url, method, payload) {
    const response = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!response.ok) throw new Error(`${method} ${url} failed`);
    return response.json();
  },
  post(url, payload) {
    return this.send(url, 'POST', payload);
  },
  put(url, payload) {
    return this.send(url, 'PUT', payload);
  },
};

function escapeHtml(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatNumber(value, digits = 0) {
  if (value === null || value === undefined || value === '') return '—';
  return Number(value).toFixed(digits);
}

function formatDate(value) {
  if (!value) return '—';
  const dateValue = new Date(value);
  if (Number.isNaN(dateValue.getTime())) return value;
  return new Intl.DateTimeFormat('zh-CN', { month: 'short', day: 'numeric' }).format(dateValue);
}

function formatSigned(value, suffix = '') {
  if (value === null || value === undefined) return '—';
  const numericValue = Number(value);
  const prefix = numericValue > 0 ? '+' : '';
  return `${prefix}${numericValue.toFixed(1)}${suffix}`;
}

function getTodayString() {
  return new Date().toISOString().slice(0, 10);
}

function getThemeColor(theme) {
  return themeColors[theme] || themeColors.mint;
}

function setAccent(element, theme) {
  if (!element) return;
  const colors = getThemeColor(theme);
  element.style.setProperty('--accent', colors.solid);
  element.style.setProperty('--accent-deep', colors.deep);
  element.style.setProperty('--accent-soft', colors.soft);
  element.style.setProperty('--accent-tint', colors.tint);
  element.style.setProperty('--accent-wash', colors.wash);
  element.style.setProperty('--accent-ink', colors.ink);
}

function setThemeMeta(theme) {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) return;
  meta.setAttribute('content', theme === 'dark' ? '#0f1827' : '#f3f6fb');
}

function setThemeIcon(theme) {
  const icon = document.getElementById('theme-icon');
  if (!icon) return;
  icon.innerHTML = theme === 'dark' ? themeIcons.dark : themeIcons.light;
}

function average(values) {
  const validValues = values.filter((value) => Number.isFinite(Number(value)));
  if (!validValues.length) return null;
  return validValues.reduce((sum, value) => sum + Number(value), 0) / validValues.length;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function getThemeClass(element) {
  if (element.classList.contains('peach')) return 'peach';
  if (element.classList.contains('sky')) return 'sky';
  if (element.classList.contains('violet')) return 'violet';
  return 'mint';
}

function applyThemeAccents(scope = document) {
  scope.querySelectorAll('.mint, .peach, .sky, .violet').forEach((element) => {
    setAccent(element, getThemeClass(element));
  });
}

function formatAnimatedValue(value, digits = 0, prefix = '', suffix = '') {
  const numericValue = digits > 0 ? value.toFixed(digits) : Math.round(value).toString();
  return `${prefix}${numericValue}${suffix}`;
}

function animateNumbers(scope = document) {
  scope.querySelectorAll('[data-animate-number]').forEach((element) => {
    const target = Number(element.dataset.animateNumber);
    if (!Number.isFinite(target)) return;

    const digits = Number(element.dataset.animateDigits || 0);
    const prefix = element.dataset.animatePrefix || '';
    const suffix = element.dataset.animateSuffix || '';
    const duration = Number(element.dataset.animateDuration || 420);
    const current = Number(element.dataset.animateCurrent || 0);

    if (prefersReducedMotion) {
      element.textContent = formatAnimatedValue(target, digits, prefix, suffix);
      element.dataset.animateCurrent = String(target);
      return;
    }

    if (Number(current) === target && element.dataset.animated === 'true') {
      element.textContent = formatAnimatedValue(target, digits, prefix, suffix);
      return;
    }

    const startValue = Number.isFinite(current) ? current : 0;
    const startTime = performance.now();

    const step = (now) => {
      const progress = clamp((now - startTime) / duration, 0, 1);
      const eased = 1 - ((1 - progress) ** 3);
      const nextValue = startValue + ((target - startValue) * eased);
      element.textContent = formatAnimatedValue(nextValue, digits, prefix, suffix);

      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        element.textContent = formatAnimatedValue(target, digits, prefix, suffix);
        element.dataset.animateCurrent = String(target);
        element.dataset.animated = 'true';
      }
    };

    requestAnimationFrame(step);
  });
}

function updateTabIndicator() {
  const indicator = document.getElementById('tab-indicator');
  const activeButton = document.querySelector('.tab-button.active');
  const tabbar = document.querySelector('.tabbar');
  if (!indicator || !activeButton || !tabbar) return;

  const buttonRect = activeButton.getBoundingClientRect();
  const barRect = tabbar.getBoundingClientRect();
  const styles = getComputedStyle(tabbar);
  const paddingLeft = Number.parseFloat(styles.paddingLeft) || 0;
  const paddingTop = Number.parseFloat(styles.paddingTop) || 0;
  document.documentElement.style.setProperty('--tab-width', `${buttonRect.width}px`);
  document.documentElement.style.setProperty('--tab-height', `${buttonRect.height}px`);
  document.documentElement.style.setProperty('--tab-x', `${buttonRect.left - barRect.left - paddingLeft}px`);
  document.documentElement.style.setProperty('--tab-y', `${buttonRect.top - barRect.top - paddingTop}px`);
}

function assignStaggerIndices() {
  document.querySelectorAll('.stagger-parent').forEach((parent) => {
    [...parent.children].forEach((child, index) => {
      if (child.classList.contains('reveal-item')) {
        child.style.setProperty('--reveal-delay', `${Math.min(index * 48, 280)}ms`);
      }
    });
  });
}

function getDashboardSnapshot() {
  const totalUsers = state.stats.length;
  const completedToday = state.stats.filter((item) => item.checked_in_today).length;
  const completionRate = totalUsers ? Math.round((completedToday / totalUsers) * 100) : 0;
  const avgBudget = average(state.stats.map((item) => item.metabolism.calorie_target));
  const jointStreak = totalUsers ? Math.min(...state.stats.map((item) => item.streak || 0)) : 0;
  const nearestGoal = state.stats
    .map((item) => item.goal.days_to_goal)
    .filter((value) => value !== null && value !== undefined)
    .sort((left, right) => left - right)[0] ?? null;
  const avgSleep = average(state.stats.map((item) => item.today_checkin?.sleep_hours ?? item.monthly_report?.avg_sleep_hours));
  const avgAdherence = average(state.stats.map((item) => item.weekly_report?.adherence));
  const avgHydration = average(state.stats.map((item) => item.today_checkin?.water_ml));
  const readiness = clamp(
    Math.round(
      (completionRate * 0.45)
      + ((avgSleep ? clamp(avgSleep / 8, 0, 1) : 0.5) * 25)
      + (clamp(jointStreak / 14, 0, 1) * 15)
      + ((avgAdherence ? clamp(avgAdherence / 100, 0, 1) : 0.5) * 15),
    ),
    0,
    100,
  );

  const readinessLabel = readiness >= 86 ? '极佳' : readiness >= 72 ? '稳定' : readiness >= 58 ? '在线' : '需调整';
  const readinessTitle = readiness >= 86
    ? '状态很整齐，适合推进计划'
    : readiness >= 72
      ? '节律稳定，继续按计划执行'
      : readiness >= 58
        ? '基础在线，优先补齐恢复'
        : '今天更适合降低波动、先稳住恢复';

  return {
    totalUsers,
    completedToday,
    completionRate,
    avgBudget: avgBudget ? Math.round(avgBudget) : null,
    jointStreak,
    nearestGoal,
    avgSleep,
    avgAdherence,
    avgHydration,
    readiness,
    readinessLabel,
    readinessTitle,
  };
}

function renderHeroStatus() {
  const snapshot = getDashboardSnapshot();
  document.getElementById('hero-status-title').textContent = snapshot.readinessTitle;
  document.getElementById('hero-status-badge').textContent = snapshot.completedToday === snapshot.totalUsers && snapshot.totalUsers ? 'All Synced' : 'Live Data';

  const readinessElement = document.getElementById('hero-readiness');
  readinessElement.dataset.animateNumber = snapshot.readiness;
  readinessElement.dataset.animateDigits = '0';

  document.getElementById('hero-ring-fill').style.setProperty('--progress', `${snapshot.readiness}%`);
  document.getElementById('hero-ring-label').textContent = snapshot.readinessLabel;

  document.getElementById('hero-signals').innerHTML = [
    {
      label: '完成率',
      value: `${snapshot.completionRate}%`,
      text: `${snapshot.completedToday}/${snapshot.totalUsers || 0} 人已记录`,
    },
    {
      label: '平均睡眠',
      value: snapshot.avgSleep ? `${snapshot.avgSleep.toFixed(1)} h` : '—',
      text: '恢复质量会直接影响波动',
    },
    {
      label: '共同连续',
      value: `${snapshot.jointStreak} 天`,
      text: snapshot.nearestGoal !== null ? `最近目标 ${snapshot.nearestGoal} 天` : '继续累计更多数据',
    },
  ].map((item, index) => `
    <div class="hero-signal reveal-item" style="--reveal-delay:${Math.min(index * 50, 180)}ms">
      <span>${item.label}</span>
      <strong>${item.value}</strong>
      <span>${item.text}</span>
    </div>
  `).join('');
}

function getUserStatsById(userId) {
  return state.stats.find((item) => item.user.id === userId) || null;
}

function getSelectedCheckinStat() {
  return getUserStatsById(state.selectedCheckinUserId);
}

function getSelectedPlannerStat() {
  return getUserStatsById(state.selectedPlannerUserId);
}

function ensureSelections() {
  if (!state.stats.length) return;
  if (!getUserStatsById(state.selectedCheckinUserId)) {
    state.selectedCheckinUserId = state.stats[0].user.id;
  }
  if (!getUserStatsById(state.selectedPlannerUserId)) {
    state.selectedPlannerUserId = state.stats[0].user.id;
  }
}

function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('show'), 2200);
}

function initTheme() {
  const savedTheme = localStorage.getItem('slim-theme') || 'light';
  document.documentElement.setAttribute('data-theme', savedTheme);
  setThemeIcon(savedTheme);
  setThemeMeta(savedTheme);
}

function toggleTheme() {
  const currentTheme = document.documentElement.getAttribute('data-theme');
  const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', nextTheme);
  localStorage.setItem('slim-theme', nextTheme);
  setThemeIcon(nextTheme);
  setThemeMeta(nextTheme);
  if (document.getElementById('tab-analytics').classList.contains('active')) {
    loadAnalytics(state.chartDays);
  }
}

function destroyCharts() {
  Object.values(state.charts).forEach((chart) => chart.destroy());
  state.charts = {};
}

function switchTab(tabId) {
  document.querySelectorAll('.tab-button').forEach((button) => {
    button.classList.toggle('active', button.dataset.tab === tabId);
  });
  document.querySelectorAll('.tab-panel').forEach((panel) => {
    panel.classList.toggle('active', panel.id === `tab-${tabId}`);
  });
  updateTabIndicator();
  refreshMotionEnhancements();
  if (tabId === 'analytics') {
    loadAnalytics(state.chartDays);
  }
}

function initCursorGlow() {
  if (!supportsFinePointer || prefersReducedMotion) return;
  const glow = document.getElementById('cursor-glow');
  document.body.classList.add('pointer-ready');
  window.addEventListener('pointermove', (event) => {
    glow.style.left = `${event.clientX}px`;
    glow.style.top = `${event.clientY}px`;
  });
}

function setupRevealObserver() {
  const elements = [...document.querySelectorAll('.reveal-item')];
  if (prefersReducedMotion) {
    elements.forEach((element) => element.classList.add('visible'));
    return;
  }

  if (state.revealObserver) {
    state.revealObserver.disconnect();
  }

  state.revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          state.revealObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.14, rootMargin: '0px 0px -30px 0px' },
  );

  elements.forEach((element, index) => {
    if (!element.style.getPropertyValue('--reveal-delay')) {
      element.style.setProperty('--reveal-delay', `${Math.min(index * 24, 180)}ms`);
    }
    state.revealObserver.observe(element);
  });
}

function setupInteractiveTilt() {
  const elements = [...document.querySelectorAll('.interactive-tilt')];
  if (!supportsFinePointer || prefersReducedMotion) {
    elements.forEach((element) => {
      element.style.transform = '';
      element.classList.remove('tilt-active');
    });
    return;
  }

  elements.forEach((element) => {
    if (element.dataset.tiltBound === 'true') return;
    element.dataset.tiltBound = 'true';

    element.addEventListener('pointermove', (event) => {
      const rect = element.getBoundingClientRect();
      const offsetX = (event.clientX - rect.left) / rect.width - 0.5;
      const offsetY = (event.clientY - rect.top) / rect.height - 0.5;
      const rotateX = offsetY * -4;
      const rotateY = offsetX * 5;
      element.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-4px)`;
      element.classList.add('tilt-active');
    });

    element.addEventListener('pointerleave', () => {
      element.style.transform = '';
      element.classList.remove('tilt-active');
    });
  });
}

function refreshMotionEnhancements() {
  assignStaggerIndices();
  setupRevealObserver();
  setupInteractiveTilt();
  animateNumbers();
  updateTabIndicator();
}

function renderUserSwitcher(containerId, selectedUserId, onSelect) {
  const container = document.getElementById(containerId);
  container.innerHTML = state.stats
    .map((item) => `
      <button type="button" class="segment-btn ${item.user.color_theme} ${selectedUserId === item.user.id ? 'active' : ''}" data-user-id="${item.user.id}">
        <span class="segment-avatar">${escapeHtml(item.user.avatar_emoji)}</span>
        <span class="segment-label">${escapeHtml(item.user.name)}</span>
      </button>
    `)
    .join('');

  container.querySelectorAll('[data-user-id]').forEach((button) => {
    button.addEventListener('click', () => onSelect(Number(button.dataset.userId)));
  });

  applyThemeAccents(container);
}

function renderHeroCards() {
  const snapshot = getDashboardSnapshot();
  const avgSleep = snapshot.avgSleep ? snapshot.avgSleep.toFixed(1) : '—';
  const avgAdherence = snapshot.avgAdherence ? Math.round(snapshot.avgAdherence) : '—';
  const avgHydration = snapshot.avgHydration ? Math.round(snapshot.avgHydration) : null;

  document.getElementById('hero-grid').innerHTML = `
    <article class="hero-card hero-card-primary mint reveal-item interactive-tilt">
      <div class="hero-card-top">
        <div>
          <div class="metric-label">Execution Rate</div>
          <p>今天已有 ${snapshot.completedToday}/${snapshot.totalUsers || 0} 位成员完成记录，整体节奏保持稳定。</p>
        </div>
        <span class="small-pill">Daily Rhythm</span>
      </div>

      <div class="hero-value">
        <span data-animate-number="${snapshot.completionRate}" data-animate-digits="0">${snapshot.completionRate}</span>
        <span class="unit">%</span>
      </div>

      <div class="hero-card-meta">
        <div class="hero-stat">
          <span>平均睡眠</span>
          <strong>${avgSleep}${avgSleep === '—' ? '' : ' h'}</strong>
        </div>
        <div class="hero-stat">
          <span>平均执行率</span>
          <strong>${avgAdherence}${avgAdherence === '—' ? '' : '%'}</strong>
        </div>
        <div class="hero-stat">
          <span>平均饮水</span>
          <strong>${avgHydration === null ? '—' : `${avgHydration} ml`}</strong>
        </div>
      </div>
    </article>

    <article class="hero-card hero-card-compact sky reveal-item interactive-tilt">
      <div class="metric-label">Calorie Budget</div>
      <div class="hero-value">
        ${snapshot.avgBudget === null ? '—' : `<span data-animate-number="${snapshot.avgBudget}" data-animate-digits="0">${snapshot.avgBudget}</span><span class="unit">kcal</span>`}
      </div>
      <p>${snapshot.avgBudget ? '依据当前代谢自动估算' : '等待更多代谢数据'}</p>
    </article>

    <article class="hero-card hero-card-compact violet reveal-item interactive-tilt">
      <div class="metric-label">Shared Streak</div>
      <div class="hero-value">
        <span data-animate-number="${snapshot.jointStreak}" data-animate-digits="0">${snapshot.jointStreak}</span>
        <span class="unit">天</span>
      </div>
      <p>按团队共同连续打卡计算</p>
    </article>

    <article class="hero-card hero-card-compact peach reveal-item interactive-tilt">
      <div class="metric-label">Nearest Goal</div>
      <div class="hero-value">
        ${snapshot.nearestGoal === null ? '—' : `<span data-animate-number="${snapshot.nearestGoal}" data-animate-digits="0">${snapshot.nearestGoal}</span><span class="unit">天</span>`}
      </div>
      <p>${snapshot.nearestGoal !== null ? '离最近目标日还有多久' : '先累计更多趋势数据'}</p>
    </article>
  `;

  applyThemeAccents(document.getElementById('hero-grid'));
}

function renderNotifications() {
  const reminders = [];
  state.notifications.forEach((item) => reminders.push({ text: item.message, level: item.type === 'milestone' ? 'high' : 'medium' }));
  state.stats.forEach((item) => item.reminders.forEach((reminder) => reminders.push(reminder)));

  const container = document.getElementById('notification-stream');
  if (!reminders.length) {
    container.innerHTML = '<span class="note-chip reveal-item">今天暂无提醒，保持当前节律就很好。</span>';
    return;
  }

  container.innerHTML = reminders
    .slice(0, 8)
    .map((item) => `<span class="note-chip ${item.level || ''} reveal-item">${escapeHtml(item.text)}</span>`)
    .join('');
}

function renderOverviewCards() {
  const container = document.getElementById('overview-cards');
  container.innerHTML = state.stats
    .map((item) => {
      const weekly = item.weekly_report;
      const theme = item.user.color_theme;
      const progress = item.progress.percent || 0;
      const nextAction = item.reminders?.[0]?.text || item.insights?.[0] || '继续保持当前节奏。';
      return `
        <article class="profile-card ${theme} reveal-item interactive-tilt">
          <div class="profile-header">
            <div class="profile-avatar">${escapeHtml(item.user.avatar_emoji)}</div>
            <div class="profile-head-copy">
              <div class="eyebrow">${item.goal.goal_label}</div>
              <h3>${escapeHtml(item.user.name)}</h3>
              <p>目标 ${formatNumber(item.target_weight, 1)} kg · 目标日 ${formatDate(item.goal.goal_date)}</p>
            </div>
            <span class="small-pill">${item.checked_in_today ? '已记录' : '待记录'}</span>
          </div>

          <div class="profile-status-copy">
            <div class="eyebrow">Next Focus</div>
            <strong>${escapeHtml(item.insights[0] || '继续保持当前节奏。')}</strong>
            <p>${escapeHtml(nextAction)}</p>
          </div>

          <div class="profile-metrics">
            <div class="metric-card">
              <div class="metric-label">当前体重</div>
              <span class="metric-value">${item.current_weight === null || item.current_weight === undefined ? '—' : `<span data-animate-number="${item.current_weight}" data-animate-digits="1">${formatNumber(item.current_weight, 1)}</span><span class="unit">kg</span>`}</span>
            </div>
            <div class="metric-card">
              <div class="metric-label">BMI</div>
              <span class="metric-value">${item.bmi.value === null || item.bmi.value === undefined ? '—' : `<span data-animate-number="${item.bmi.value}" data-animate-digits="1">${item.bmi.value}</span>`}</span>
              <span class="meta-text">${item.bmi.category || '待记录'}</span>
            </div>
            <div class="metric-card">
              <div class="metric-label">今日结余</div>
              <span class="metric-value">${item.metabolism.remaining_today ?? '—'}</span>
              <span class="meta-text">kcal</span>
            </div>
          </div>

          <div class="meta-list">
            <div class="progress-row">
              <span>目标进度 ${progress.toFixed(1)}%</span>
              <span>${item.progress.remaining_kg ?? '—'} kg 待完成</span>
            </div>
            <div class="progress-track"><div class="progress-bar" style="width:${Math.min(progress, 100)}%"></div></div>
            <div class="metric-row">
              <span class="metric-pill">BMR ${item.metabolism.bmr ?? '—'}</span>
              <span class="metric-pill">TDEE ${item.metabolism.tdee ?? '—'}</span>
              <span class="metric-pill">连续 ${item.streak} 天</span>
            </div>
            <div class="stack-list">
              <div class="stack-item">
                <strong>本周节奏</strong>
                <div class="stack-item-sub">打卡 ${weekly.adherence}% · 运动 ${weekly.total_workout_minutes} 分钟 · 体重变化 ${formatSigned(weekly.weight_change, 'kg')}</div>
              </div>
              <div class="stack-item">
                <strong>恢复提示</strong>
                <div class="stack-item-sub">${escapeHtml(item.insights[1] || item.insights[0] || '继续保持当前节奏。')}</div>
              </div>
            </div>
            <div class="notification-stream">
              ${item.badges.map((badge) => `<span class="badge-pill">${badge.icon} ${escapeHtml(badge.label)}</span>`).join('')}
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  applyThemeAccents(container);
}

function renderOverview() {
  renderHeroStatus();
  renderHeroCards();
  renderNotifications();
  renderOverviewCards();
}

function fillCheckinForm(record) {
  document.getElementById('input-weight').value = record?.weight ?? '';
  document.getElementById('select-exercise').value = record?.exercise_type ?? '';
  document.getElementById('input-duration').value = record?.exercise_duration ?? '';
  document.getElementById('input-calories').value = record?.calories ?? '';
  document.getElementById('input-intake').value = record?.calorie_intake ?? '';
  document.getElementById('input-protein').value = record?.protein_g ?? '';
  document.getElementById('input-carbs').value = record?.carbs_g ?? '';
  document.getElementById('input-fat').value = record?.fat_g ?? '';
  document.getElementById('input-water').value = record?.water_ml ?? '';
  document.getElementById('input-sleep').value = record?.sleep_hours ?? '';
  document.getElementById('input-steps').value = record?.steps ?? '';
  document.getElementById('input-meals').value = record?.meals ?? '';
  document.getElementById('input-note').value = record?.note ?? '';
  state.selectedMood = record?.mood || '💪';
  document.querySelectorAll('.mood-btn').forEach((button) => {
    button.classList.toggle('active', button.dataset.mood === state.selectedMood);
  });
}

async function loadCheckinByDate() {
  const selected = getSelectedCheckinStat();
  if (!selected) return;
  const selectedDate = document.getElementById('checkin-date').value || getTodayString();

  if (selectedDate === getTodayString() && selected.today_checkin) {
    fillCheckinForm(selected.today_checkin);
    renderCheckinSummary();
    return;
  }

  const records = await API.get(`/api/checkins?user_id=${selected.user.id}&start_date=${selectedDate}&end_date=${selectedDate}`);
  fillCheckinForm(records[0] || null);
  renderCheckinSummary();
}

function renderCheckinSummary() {
  const selected = getSelectedCheckinStat();
  if (!selected) return;

  const intake = Number(document.getElementById('input-intake').value || 0);
  const burn = Number(document.getElementById('input-calories').value || 0);
  const water = Number(document.getElementById('input-water').value || 0);
  const protein = Number(document.getElementById('input-protein').value || 0);
  const carbs = Number(document.getElementById('input-carbs').value || 0);
  const fat = Number(document.getElementById('input-fat').value || 0);
  const target = selected.metabolism.calorie_target || 0;
  const remaining = target + burn - intake;

  document.getElementById('checkin-user-name').textContent = selected.user.name;
  document.getElementById('checkin-summary').innerHTML = `
    <div class="summary-spotlight">
      <div class="eyebrow">Energy Balance</div>
      <div class="summary-value">
        ${target ? `<span>${remaining > 0 ? '+' : remaining < 0 ? '−' : ''}</span><span data-animate-number="${Math.abs(remaining || 0)}" data-animate-digits="0">${Math.abs(remaining || 0)}</span><span class="unit">kcal</span>` : '—'}
      </div>
      <div class="summary-meta">${target ? `目标 ${target} + 运动 ${burn} - 摄入 ${intake}` : '等待系统生成每日热量预算'}</div>
    </div>
    <div class="summary-row"><span>每日目标</span><strong>${target || '—'} kcal</strong></div>
    <div class="summary-row"><span>宏量建议</span><strong>P ${selected.metabolism.protein_target ?? '—'} / C ${selected.metabolism.carb_target ?? '—'} / F ${selected.metabolism.fat_target ?? '—'}</strong></div>
    <div class="summary-row"><span>已填宏量</span><strong>P ${protein || 0} / C ${carbs || 0} / F ${fat || 0}</strong></div>
    <div class="summary-row"><span>饮水进度</span><strong>${water} / 2000 ml</strong></div>
  `;
}

function renderCheckinPanel() {
  renderUserSwitcher('checkin-user-switcher', state.selectedCheckinUserId, async (userId) => {
    state.selectedCheckinUserId = userId;
    renderCheckinPanel();
    await loadCheckinByDate();
  });

  const selected = getSelectedCheckinStat();
  if (!selected) return;
  document.getElementById('checkin-date').value ||= getTodayString();
  setAccent(document.getElementById('checkin-form'), selected.user.color_theme);
  document.querySelectorAll('#tab-checkin .glass-card').forEach((card) => setAccent(card, selected.user.color_theme));
  fillCheckinForm(selected.today_checkin || null);
  renderCheckinSummary();
}

function renderReportCards() {
  const container = document.getElementById('report-cards');
  container.innerHTML = state.stats
    .map((item) => {
      const weekly = item.weekly_report;
      const monthly = item.monthly_report;
      return `
        <div class="report-card ${item.user.color_theme} reveal-item interactive-tilt">
          <div>
            <div class="eyebrow">${item.goal.goal_label}</div>
            <strong>${escapeHtml(item.user.name)}</strong>
          </div>
          <p>目标节奏 ${item.goal.required_weekly_change ?? '—'} kg/周 · 预计达成 ${item.goal.projected_goal_date ? formatDate(item.goal.projected_goal_date) : '数据不足'}</p>
          <div class="report-metrics">
            <div class="report-metric"><span>周打卡率</span><strong>${weekly.adherence}%</strong></div>
            <div class="report-metric"><span>周体重变化</span><strong>${formatSigned(weekly.weight_change, 'kg')}</strong></div>
            <div class="report-metric"><span>周平均摄入</span><strong>${weekly.avg_calorie_intake ?? '—'} kcal</strong></div>
            <div class="report-metric"><span>月平均睡眠</span><strong>${monthly.avg_sleep_hours ?? '—'} h</strong></div>
            <div class="report-metric"><span>月平均步数</span><strong>${monthly.avg_steps ?? '—'}</strong></div>
            <div class="report-metric"><span>月运动时长</span><strong>${monthly.total_workout_minutes} 分钟</strong></div>
          </div>
        </div>
      `;
    })
    .join('');

  applyThemeAccents(container);
}

function renderAchievementWall() {
  const container = document.getElementById('achievement-wall');
  container.innerHTML = state.stats
    .map((item) => `
      <div class="achievement-card ${item.user.color_theme} reveal-item interactive-tilt">
        <strong>${escapeHtml(item.user.avatar_emoji)} ${escapeHtml(item.user.name)}</strong>
        <div>${item.badges.map((badge) => `${badge.icon} ${escapeHtml(badge.label)}`).join(' · ') || '持续记录中'}</div>
        <div class="muted">预计达成：${item.goal.projected_goal_date ? formatDate(item.goal.projected_goal_date) : '数据不足'}</div>
      </div>
    `)
    .join('');

  applyThemeAccents(container);
}

function getChartTheme() {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  return {
    gridColor: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(15,23,42,0.06)',
    tickColor: isDark ? '#a8b5c9' : '#728197',
    tooltipBg: isDark ? 'rgba(15,24,41,0.9)' : 'rgba(255,255,255,0.9)',
    tooltipText: isDark ? '#edf4ff' : '#162033',
  };
}

function buildDatasets(history, key) {
  const labels = [...new Set(Object.values(history).flatMap((entry) => entry[key].map((point) => point.date)))].sort();
  const datasets = Object.values(history).map((entry) => {
    const theme = getThemeColor(entry.color_theme);
    const lookup = new Map(entry[key].map((point) => [point.date, key === 'weights' ? point.weight : point.balance]));
    return {
      label: entry.name,
      data: labels.map((label) => (lookup.has(label) ? lookup.get(label) : null)),
      borderColor: theme.deep,
      backgroundColor: theme.soft,
      pointBackgroundColor: theme.deep,
      pointBorderColor: '#fff',
      pointBorderWidth: 1.5,
      pointRadius: 0,
      pointHoverRadius: 4,
      tension: 0.42,
      spanGaps: true,
      fill: true,
      borderWidth: 2,
    };
  });
  return { labels, datasets };
}

function renderLineChart(canvasId, labels, datasets, yLabel) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  if (state.charts[canvasId]) state.charts[canvasId].destroy();

  const chartTheme = getChartTheme();
  state.charts[canvasId] = new Chart(canvas, {
    type: 'line',
    data: { labels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          labels: {
            color: chartTheme.tickColor,
            usePointStyle: true,
            pointStyle: 'circle',
            boxWidth: 8,
            boxHeight: 8,
            padding: 18,
            font: { size: 12, weight: 500 },
          },
        },
        tooltip: {
          backgroundColor: chartTheme.tooltipBg,
          titleColor: chartTheme.tooltipText,
          bodyColor: chartTheme.tooltipText,
          borderColor: 'rgba(255,255,255,0.08)',
          borderWidth: 1,
          padding: 12,
        },
      },
      scales: {
        x: {
          ticks: { color: chartTheme.tickColor, maxRotation: 0, padding: 10 },
          grid: { color: chartTheme.gridColor },
          border: { display: false },
        },
        y: {
          ticks: { color: chartTheme.tickColor, padding: 10 },
          grid: { color: chartTheme.gridColor },
          border: { display: false },
          title: { display: true, text: yLabel, color: chartTheme.tickColor },
        },
      },
    },
  });
}

function renderPredictionHint() {
  const dates = state.stats.map((item) => item.goal.projected_goal_date).filter(Boolean).sort();
  document.getElementById('prediction-hint').textContent = dates.length ? `预测最早达成：${formatDate(dates[0])}` : '先累计更多体重数据';
}

async function renderHeatmap() {
  const records = await API.get('/api/heatmap?months=3');
  const container = document.getElementById('heatmap-wrapper');
  const totalDays = 56;
  const days = Array.from({ length: totalDays }, (_, index) => {
    const dateValue = new Date();
    dateValue.setDate(dateValue.getDate() - (totalDays - index - 1));
    return dateValue.toISOString().slice(0, 10);
  });

  container.innerHTML = state.stats
    .map((item) => {
      const recordMap = new Map(records.filter((record) => record.user_id === item.user.id).map((record) => [record.check_date, record]));
      return `
        <div class="heatmap-row ${item.user.color_theme} reveal-item">
          <div class="heatmap-label">${escapeHtml(item.user.name)}</div>
          <div class="heatmap-grid">
            ${days.map((day) => {
              const record = recordMap.get(day);
              const duration = Number(record?.exercise_duration || 0);
              let level = 0;
              if (duration >= 60) level = 4;
              else if (duration >= 35) level = 3;
              else if (duration >= 15) level = 2;
              else if (duration > 0) level = 1;
              return `<span class="heatmap-cell level-${level}" title="${day} ${duration ? `${duration} 分钟` : '未训练'}"></span>`;
            }).join('')}
          </div>
        </div>
      `;
    })
    .join('');

  container.querySelectorAll('.heatmap-row').forEach((row) => {
    const theme = row.classList.contains('peach')
      ? 'peach'
      : row.classList.contains('sky')
        ? 'sky'
        : row.classList.contains('violet')
          ? 'violet'
          : 'mint';
    setAccent(row, theme);
  });
}

async function loadAnalytics(days = state.chartDays) {
  state.chartDays = days;
  document.querySelectorAll('#days-switcher .segment-btn').forEach((button) => {
    button.classList.toggle('active', Number(button.dataset.days) === days);
  });

  const history = await API.get(`/api/weight-history?days=${days}`);
  const weightData = buildDatasets(history, 'weights');
  const balanceData = buildDatasets(history, 'balance');
  renderLineChart('weight-chart', weightData.labels.map(formatDate), weightData.datasets, '体重 (kg)');
  renderLineChart('balance-chart', balanceData.labels.map(formatDate), balanceData.datasets, '热量结余 (kcal)');
  renderPredictionHint();
  renderReportCards();
  renderAchievementWall();
  await renderHeatmap();
  refreshMotionEnhancements();
}

function fillPlannerForm() {
  const selected = getSelectedPlannerStat();
  if (!selected) return;
  const user = selected.user;
  document.getElementById('planner-name').value = user.name || '';
  document.getElementById('planner-avatar').value = user.avatar_emoji || '';
  document.getElementById('planner-sex').value = user.sex || 'female';
  document.getElementById('planner-age').value = user.age || '';
  document.getElementById('planner-height').value = user.height_cm || '';
  document.getElementById('planner-activity').value = user.activity_level || 'moderate';
  document.getElementById('planner-goal-type').value = user.goal_type || 'fat_loss';
  document.getElementById('planner-target-weight').value = user.target_weight || '';
  document.getElementById('planner-goal-date').value = user.goal_date || getTodayString();
  document.getElementById('planner-weekly-rate').value = user.weekly_goal_rate || 0.5;
  document.getElementById('planner-theme').value = user.color_theme || 'mint';
}

function renderPlannerSummary() {
  const selected = getSelectedPlannerStat();
  if (!selected) return;
  const metabolism = selected.metabolism;
  document.getElementById('planner-user-name').textContent = selected.user.name;
  document.getElementById('planner-summary').innerHTML = `
    <div class="summary-spotlight">
      <div class="eyebrow">Daily Budget</div>
      <div class="summary-value">${metabolism.calorie_target === null || metabolism.calorie_target === undefined ? '—' : `<span data-animate-number="${metabolism.calorie_target}" data-animate-digits="0">${metabolism.calorie_target}</span><span class="unit">kcal</span>`}</div>
      <div class="summary-meta">系统会根据基础代谢、活动系数与目标路径实时调整预算。</div>
    </div>
    <div class="summary-row"><span>BMR</span><strong>${metabolism.bmr ?? '—'} kcal</strong></div>
    <div class="summary-row"><span>TDEE</span><strong>${metabolism.tdee ?? '—'} kcal</strong></div>
    <div class="summary-row"><span>宏量建议</span><strong>P ${metabolism.protein_target ?? '—'} / C ${metabolism.carb_target ?? '—'} / F ${metabolism.fat_target ?? '—'}</strong></div>
    <div class="summary-row"><span>目标节奏</span><strong>${selected.goal.required_weekly_change ?? '—'} kg/周</strong></div>
    <div class="summary-row"><span>预计达成</span><strong>${selected.goal.projected_goal_date ? formatDate(selected.goal.projected_goal_date) : '数据不足'}</strong></div>
  `;
}

function renderInsightList() {
  const selected = getSelectedPlannerStat();
  if (!selected) return;
  const items = [...selected.insights, ...selected.reminders.map((item) => item.text)].slice(0, 5);
  const container = document.getElementById('insight-list');
  container.innerHTML = items
    .map((item) => `
      <div class="stack-item reveal-item interactive-tilt">
        <strong>建议</strong>
        <div class="stack-item-sub">${escapeHtml(item)}</div>
      </div>
    `)
    .join('');
}

function renderRecipes() {
  const selected = getSelectedPlannerStat();
  if (!selected) return;
  const container = document.getElementById('recipe-list');
  container.innerHTML = selected.recipes
    .map((recipe) => `
      <div class="recipe-card ${selected.user.color_theme} reveal-item interactive-tilt">
        <div class="eyebrow">${escapeHtml(recipe.meal_type)}</div>
        <strong>${escapeHtml(recipe.name)}</strong>
        <p>${recipe.calories} kcal · 蛋白 ${recipe.protein} g</p>
        <p>${escapeHtml(recipe.description)}</p>
      </div>
    `)
    .join('');

  applyThemeAccents(container);
}

function renderPlannerModes() {
  const selected = getSelectedPlannerStat();
  if (!selected) return;

  const goalType = document.getElementById('planner-goal-type').value || selected.user.goal_type;
  const rate = Number(document.getElementById('planner-weekly-rate').value || selected.user.weekly_goal_rate || 0.5);
  const modes = [
    {
      key: 'fat_loss',
      title: '稳态减脂',
      rate: 0.5,
      note: '轻赤字推进，适合长期稳定执行。',
    },
    {
      key: 'maintain',
      title: '精细维持',
      rate: 0.1,
      note: '用于平台期、恢复周或体重稳定阶段。',
    },
    {
      key: 'muscle_gain',
      title: '训练强化',
      rate: 0.3,
      note: '提高训练与恢复预算，适合增肌或表现提升。',
    },
  ];

  const container = document.getElementById('planner-mode-strip');
  container.innerHTML = modes.map((mode) => `
    <button type="button" class="mode-card ${selected.user.color_theme} reveal-item interactive-tilt ${goalType === mode.key ? 'active' : ''}" data-goal-type="${mode.key}" data-rate="${mode.rate}">
      <span>${goalType === mode.key && Math.abs(rate - mode.rate) < 0.25 ? 'Current Strategy' : 'Strategy'}</span>
      <strong>${mode.title}</strong>
      <p>${mode.note}</p>
    </button>
  `).join('');

  container.querySelectorAll('.mode-card').forEach((button) => {
    button.addEventListener('click', () => {
      document.getElementById('planner-goal-type').value = button.dataset.goalType;
      document.getElementById('planner-weekly-rate').value = button.dataset.rate;
      renderPlannerModes();
    });
  });

  applyThemeAccents(container);
}

function renderPlannerPanel() {
  renderUserSwitcher('planner-user-switcher', state.selectedPlannerUserId, (userId) => {
    state.selectedPlannerUserId = userId;
    renderPlannerPanel();
    refreshMotionEnhancements();
  });

  const selected = getSelectedPlannerStat();
  if (!selected) return;
  setAccent(document.getElementById('planner-form'), selected.user.color_theme);
  const plannerCards = document.querySelectorAll('#tab-planner .glass-card');
  plannerCards.forEach((card) => setAccent(card, selected.user.color_theme));
  fillPlannerForm();
  renderPlannerModes();
  renderPlannerSummary();
  renderInsightList();
  renderRecipes();
}

async function handleCheckinSubmit(event) {
  event.preventDefault();
  const selected = getSelectedCheckinStat();
  if (!selected) return;

  const payload = {
    user_id: selected.user.id,
    check_date: document.getElementById('checkin-date').value || getTodayString(),
    weight: document.getElementById('input-weight').value || null,
    exercise_type: document.getElementById('select-exercise').value,
    exercise_duration: document.getElementById('input-duration').value || 0,
    calories: document.getElementById('input-calories').value || 0,
    calorie_intake: document.getElementById('input-intake').value || 0,
    protein_g: document.getElementById('input-protein').value || 0,
    carbs_g: document.getElementById('input-carbs').value || 0,
    fat_g: document.getElementById('input-fat').value || 0,
    water_ml: document.getElementById('input-water').value || 0,
    sleep_hours: document.getElementById('input-sleep').value || 0,
    steps: document.getElementById('input-steps').value || 0,
    mood: state.selectedMood,
    meals: document.getElementById('input-meals').value,
    note: document.getElementById('input-note').value,
  };

  const hasContent = Object.entries(payload).some(([key, value]) => key !== 'user_id' && key !== 'check_date' && value && String(value).trim() !== '');
  if (!hasContent) {
    showToast('至少填写一项数据再保存');
    return;
  }

  await API.post('/api/checkin', payload);
  showToast('今日记录已保存');
  await refreshApp();
  await loadCheckinByDate();
}

async function handlePlannerSubmit(event) {
  event.preventDefault();
  const selected = getSelectedPlannerStat();
  if (!selected) return;

  const payload = {
    name: document.getElementById('planner-name').value.trim(),
    avatar_emoji: document.getElementById('planner-avatar').value.trim() || '🏃',
    sex: document.getElementById('planner-sex').value,
    age: Number(document.getElementById('planner-age').value || 0),
    height_cm: Number(document.getElementById('planner-height').value || 0),
    activity_level: document.getElementById('planner-activity').value,
    goal_type: document.getElementById('planner-goal-type').value,
    target_weight: Number(document.getElementById('planner-target-weight').value || 0),
    goal_date: document.getElementById('planner-goal-date').value,
    weekly_goal_rate: Number(document.getElementById('planner-weekly-rate').value || 0.5),
    color_theme: document.getElementById('planner-theme').value,
  };

  await API.put(`/api/users/${selected.user.id}`, payload);
  showToast('方案已更新');
  await refreshApp();
}

async function refreshApp() {
  const payload = await API.get('/api/stats');
  state.stats = payload.users || [];
  state.notifications = payload.notifications || [];
  ensureSelections();
  renderOverview();
  renderCheckinPanel();
  renderPlannerPanel();
  applyThemeAccents();
  refreshMotionEnhancements();

  if (document.getElementById('tab-analytics').classList.contains('active')) {
    await loadAnalytics(state.chartDays);
  } else {
    destroyCharts();
  }
}

function bindEvents() {
  document.getElementById('theme-toggle').addEventListener('click', toggleTheme);
  document.querySelectorAll('.tab-button').forEach((button) => {
    button.addEventListener('click', () => switchTab(button.dataset.tab));
  });
  document.querySelectorAll('#days-switcher .segment-btn').forEach((button) => {
    button.addEventListener('click', () => loadAnalytics(Number(button.dataset.days)));
  });
  document.getElementById('checkin-form').addEventListener('submit', handleCheckinSubmit);
  document.getElementById('planner-form').addEventListener('submit', handlePlannerSubmit);
  document.getElementById('checkin-date').addEventListener('change', loadCheckinByDate);
  ['input-intake', 'input-calories', 'input-water', 'input-protein', 'input-carbs', 'input-fat'].forEach((id) => {
    document.getElementById(id).addEventListener('input', renderCheckinSummary);
  });
  ['planner-goal-type', 'planner-weekly-rate'].forEach((id) => {
    document.getElementById(id).addEventListener('input', renderPlannerModes);
  });
  document.querySelectorAll('.mood-btn').forEach((button) => {
    button.addEventListener('click', () => {
      state.selectedMood = button.dataset.mood;
      document.querySelectorAll('.mood-btn').forEach((item) => item.classList.toggle('active', item === button));
    });
  });
  window.addEventListener('resize', updateTabIndicator);
}

document.addEventListener('DOMContentLoaded', async () => {
  initTheme();
  initCursorGlow();
  document.getElementById('checkin-date').value = getTodayString();
  bindEvents();
  await refreshApp();
  await loadCheckinByDate();
  updateTabIndicator();
});
