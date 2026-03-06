import os
import sqlite3
from datetime import date, timedelta
from statistics import mean

from flask import Flask, jsonify, render_template, request


app = Flask(__name__)

DATABASE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'daka.db')

ACTIVITY_FACTORS = {
    'sedentary': 1.2,
    'light': 1.375,
    'moderate': 1.55,
    'active': 1.725,
    'athlete': 1.9,
}

ACTIVITY_LABELS = {
    'sedentary': '久坐',
    'light': '轻活动',
    'moderate': '中等活动',
    'active': '高活动',
    'athlete': '运动量很高',
}

GOAL_LABELS = {
    'fat_loss': '减脂',
    'maintain': '维持',
    'muscle_gain': '增肌',
}

RECIPE_LIBRARY = [
    {
        'name': '鸡胸藜麦能量碗',
        'meal_type': '午餐',
        'calories': 430,
        'protein': 38,
        'carbs': 36,
        'fat': 14,
        'goal_types': ['fat_loss', 'maintain'],
        'tags': ['高蛋白', '高饱腹'],
        'description': '鸡胸肉、藜麦、羽衣甘蓝和牛油果，适合控制总热量。',
    },
    {
        'name': '酸奶莓果燕麦杯',
        'meal_type': '早餐',
        'calories': 320,
        'protein': 24,
        'carbs': 35,
        'fat': 9,
        'goal_types': ['fat_loss', 'maintain'],
        'tags': ['快手', '控糖友好'],
        'description': '希腊酸奶搭配燕麦和莓果，适合早晨补充蛋白。',
    },
    {
        'name': '三文鱼彩蔬拼盘',
        'meal_type': '晚餐',
        'calories': 510,
        'protein': 35,
        'carbs': 28,
        'fat': 26,
        'goal_types': ['maintain', 'muscle_gain'],
        'tags': ['优质脂肪', '恢复'],
        'description': '烤三文鱼搭配西兰花和南瓜，适合训练后的恢复。',
    },
    {
        'name': '牛肉糙米饭盒',
        'meal_type': '午餐',
        'calories': 560,
        'protein': 42,
        'carbs': 48,
        'fat': 20,
        'goal_types': ['maintain', 'muscle_gain'],
        'tags': ['高蛋白', '训练日'],
        'description': '瘦牛肉、糙米和烤彩椒，适合提升训练日表现。',
    },
    {
        'name': '豆腐虾仁蔬菜锅',
        'meal_type': '晚餐',
        'calories': 380,
        'protein': 34,
        'carbs': 22,
        'fat': 16,
        'goal_types': ['fat_loss', 'maintain'],
        'tags': ['低油', '高蛋白'],
        'description': '清淡但饱腹感强，适合晚间控制能量摄入。',
    },
    {
        'name': '香蕉花生酱奶昔',
        'meal_type': '加餐',
        'calories': 360,
        'protein': 28,
        'carbs': 30,
        'fat': 14,
        'goal_types': ['maintain', 'muscle_gain'],
        'tags': ['便携', '训练后'],
        'description': '乳清、香蕉和花生酱组合，适合补充蛋白和碳水。',
    },
]


def get_db():
    db = sqlite3.connect(DATABASE)
    db.row_factory = sqlite3.Row
    return db


def dict_row(row):
    return dict(row) if row else None


def safe_float(value, default=None):
    if value in (None, ''):
        return default
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def safe_int(value, default=None):
    if value in (None, ''):
        return default
    try:
        return int(float(value))
    except (TypeError, ValueError):
        return default


def parse_iso_date(value):
    if not value:
        return None
    try:
        return date.fromisoformat(value)
    except (TypeError, ValueError):
        return None


def round_or_none(value, digits=0):
    if value is None:
        return None
    return round(value, digits)


def ensure_column(db, table_name, column_name, definition):
    existing_columns = {
        row['name']
        for row in db.execute(f'PRAGMA table_info({table_name})').fetchall()
    }
    if column_name not in existing_columns:
        db.execute(f'ALTER TABLE {table_name} ADD COLUMN {column_name} {definition}')


def init_db():
    db = get_db()
    db.executescript(
        '''
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            avatar_emoji TEXT DEFAULT '🏃',
            target_weight REAL DEFAULT 60.0,
            color_theme TEXT DEFAULT 'mint',
            sex TEXT DEFAULT 'female',
            age INTEGER DEFAULT 28,
            height_cm REAL DEFAULT 165.0,
            activity_level TEXT DEFAULT 'moderate',
            goal_type TEXT DEFAULT 'fat_loss',
            goal_date TEXT,
            weekly_goal_rate REAL DEFAULT 0.5,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS checkins (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            check_date DATE NOT NULL,
            weight REAL,
            exercise_type TEXT,
            exercise_duration INTEGER DEFAULT 0,
            calories INTEGER DEFAULT 0,
            calorie_intake INTEGER DEFAULT 0,
            protein_g REAL DEFAULT 0,
            carbs_g REAL DEFAULT 0,
            fat_g REAL DEFAULT 0,
            water_ml INTEGER DEFAULT 0,
            sleep_hours REAL DEFAULT 0,
            steps INTEGER DEFAULT 0,
            mood TEXT,
            meals TEXT DEFAULT '',
            note TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id),
            UNIQUE(user_id, check_date)
        );
        '''
    )

    ensure_column(db, 'users', 'sex', "TEXT DEFAULT 'female'")
    ensure_column(db, 'users', 'age', 'INTEGER DEFAULT 28')
    ensure_column(db, 'users', 'height_cm', 'REAL DEFAULT 165.0')
    ensure_column(db, 'users', 'activity_level', "TEXT DEFAULT 'moderate'")
    ensure_column(db, 'users', 'goal_type', "TEXT DEFAULT 'fat_loss'")
    ensure_column(db, 'users', 'goal_date', 'TEXT')
    ensure_column(db, 'users', 'weekly_goal_rate', 'REAL DEFAULT 0.5')

    ensure_column(db, 'checkins', 'calorie_intake', 'INTEGER DEFAULT 0')
    ensure_column(db, 'checkins', 'protein_g', 'REAL DEFAULT 0')
    ensure_column(db, 'checkins', 'carbs_g', 'REAL DEFAULT 0')
    ensure_column(db, 'checkins', 'fat_g', 'REAL DEFAULT 0')
    ensure_column(db, 'checkins', 'water_ml', 'INTEGER DEFAULT 0')
    ensure_column(db, 'checkins', 'sleep_hours', 'REAL DEFAULT 0')
    ensure_column(db, 'checkins', 'steps', 'INTEGER DEFAULT 0')
    ensure_column(db, 'checkins', 'meals', "TEXT DEFAULT ''")

    default_goal_date = (date.today() + timedelta(days=120)).isoformat()
    db.execute(
        '''
        UPDATE users
        SET sex = COALESCE(NULLIF(sex, ''), 'female'),
            age = COALESCE(age, 28),
            height_cm = COALESCE(height_cm, 165.0),
            activity_level = COALESCE(NULLIF(activity_level, ''), 'moderate'),
            goal_type = COALESCE(NULLIF(goal_type, ''), 'fat_loss'),
            goal_date = COALESCE(NULLIF(goal_date, ''), ?),
            weekly_goal_rate = COALESCE(weekly_goal_rate, 0.5)
        ''',
        (default_goal_date,),
    )
    db.execute(
        '''
        UPDATE checkins
        SET calorie_intake = COALESCE(calorie_intake, 0),
            protein_g = COALESCE(protein_g, 0),
            carbs_g = COALESCE(carbs_g, 0),
            fat_g = COALESCE(fat_g, 0),
            water_ml = COALESCE(water_ml, 0),
            sleep_hours = COALESCE(sleep_hours, 0),
            steps = COALESCE(steps, 0),
            meals = COALESCE(meals, '')
        '''
    )

    existing = db.execute('SELECT COUNT(*) AS total FROM users').fetchone()['total']
    if existing == 0:
        users = [
            ('大A', '🏃', 70.0, 'mint', 'male', 29, 178.0, 'active', 'fat_loss', default_goal_date, 0.5),
            ('小A', '🌷', 50.0, 'peach', 'female', 26, 163.0, 'light', 'fat_loss', default_goal_date, 0.4),
        ]
        db.executemany(
            '''
            INSERT INTO users (
                name, avatar_emoji, target_weight, color_theme, sex,
                age, height_cm, activity_level, goal_type, goal_date, weekly_goal_rate
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ''',
            users,
        )

    db.commit()
    db.close()


def calculate_bmi(weight, height_cm):
    if not weight or not height_cm:
        return None
    height_m = height_cm / 100
    if height_m <= 0:
        return None
    return weight / (height_m * height_m)


def bmi_category(bmi_value):
    if bmi_value is None:
        return None
    if bmi_value < 18.5:
        return '偏瘦'
    if bmi_value < 24:
        return '正常'
    if bmi_value < 28:
        return '超重'
    return '肥胖'

def calculate_bmr(sex, weight, height_cm, age_value):
    if not all(value is not None for value in [weight, height_cm, age_value]):
        return None
    base_value = 10 * weight + 6.25 * height_cm - 5 * age_value
    if sex == 'male':
        return base_value + 5
    if sex == 'female':
        return base_value - 161
    return base_value - 78


def calculate_metabolism(user, current_weight, today_checkin):
    height_cm = safe_float(user.get('height_cm'))
    age_value = safe_int(user.get('age'))
    weekly_goal_rate = abs(safe_float(user.get('weekly_goal_rate'), 0.5) or 0.5)
    goal_type = user.get('goal_type') or 'fat_loss'
    bmr_value = calculate_bmr(user.get('sex'), current_weight, height_cm, age_value)
    tdee_value = None
    calorie_target = None
    if bmr_value is not None:
        activity_factor = ACTIVITY_FACTORS.get(user.get('activity_level'), 1.55)
        tdee_value = bmr_value * activity_factor
        daily_adjustment = min(max(weekly_goal_rate * 7700 / 7, 0), 1100)
        minimum_intake = 1500 if user.get('sex') == 'male' else 1200
        if goal_type == 'fat_loss':
            calorie_target = max(tdee_value - daily_adjustment, minimum_intake)
        elif goal_type == 'muscle_gain':
            calorie_target = tdee_value + max(220, daily_adjustment * 0.55)
        else:
            calorie_target = tdee_value

    protein_factor = {'fat_loss': 1.9, 'maintain': 1.6, 'muscle_gain': 2.0}.get(goal_type, 1.7)
    fat_factor = {'fat_loss': 0.8, 'maintain': 0.9, 'muscle_gain': 1.0}.get(goal_type, 0.9)

    protein_target = round(current_weight * protein_factor) if current_weight else None
    fat_target = round(current_weight * fat_factor) if current_weight else None
    carb_target = None
    if calorie_target is not None and protein_target is not None and fat_target is not None:
        carb_calories = calorie_target - protein_target * 4 - fat_target * 9
        carb_target = max(round(carb_calories / 4), 0)

    intake = safe_int(today_checkin.get('calorie_intake') if today_checkin else 0, 0)
    exercise_burn = safe_int(today_checkin.get('calories') if today_checkin else 0, 0)
    remaining = None
    if calorie_target is not None:
        remaining = calorie_target + exercise_burn - intake

    return {
        'bmr': round_or_none(bmr_value),
        'tdee': round_or_none(tdee_value),
        'calorie_target': round_or_none(calorie_target),
        'protein_target': protein_target,
        'carb_target': carb_target,
        'fat_target': fat_target,
        'remaining_today': round_or_none(remaining),
        'activity_label': ACTIVITY_LABELS.get(user.get('activity_level'), '中等活动'),
        'goal_label': GOAL_LABELS.get(goal_type, '减脂'),
        'goal_type': goal_type,
    }


def calculate_streak(db, user_id):
    streak = 0
    current_day = date.today()
    while True:
        result = db.execute(
            'SELECT id FROM checkins WHERE user_id = ? AND check_date = ?',
            (user_id, current_day.isoformat()),
        ).fetchone()
        if not result:
            break
        streak += 1
        current_day -= timedelta(days=1)
    return streak


def get_progress(start_weight, current_weight, target_weight):
    if start_weight is None or current_weight is None or target_weight is None:
        return {'percent': 0, 'remaining_kg': None, 'direction': 'fat_loss'}

    direction = 'fat_loss' if target_weight <= start_weight else 'muscle_gain'
    total_change = abs(start_weight - target_weight)
    completed_change = abs(start_weight - current_weight)
    percent = 100 if total_change == 0 else max(0, min(100, completed_change / total_change * 100))
    return {
        'percent': round(percent, 1),
        'remaining_kg': round(abs(current_weight - target_weight), 1),
        'direction': direction,
    }


def get_required_weekly_change(current_weight, target_weight, goal_date_value):
    goal_date_obj = parse_iso_date(goal_date_value)
    if current_weight is None or target_weight is None or goal_date_obj is None:
        return None, None
    days_remaining = (goal_date_obj - date.today()).days
    if days_remaining <= 0:
        return 0, days_remaining
    weeks_remaining = max(days_remaining / 7, 1)
    return round(abs(current_weight - target_weight) / weeks_remaining, 2), days_remaining


def get_projected_goal_date(records, target_weight):
    weighted_records = [record for record in records if record.get('weight') is not None and parse_iso_date(record.get('check_date'))]
    if len(weighted_records) < 2 or target_weight is None:
        return None

    first_record = weighted_records[0]
    last_record = weighted_records[-1]
    first_date = parse_iso_date(first_record['check_date'])
    last_date = parse_iso_date(last_record['check_date'])
    if not first_date or not last_date or first_date == last_date:
        return None

    daily_change = (last_record['weight'] - first_record['weight']) / (last_date - first_date).days
    latest_weight = last_record['weight']
    if target_weight < latest_weight and daily_change >= -0.02:
        return None
    if target_weight > latest_weight and daily_change <= 0.02:
        return None

    days_needed = (target_weight - latest_weight) / daily_change
    if days_needed < 0 or days_needed > 540:
        return None
    return (last_date + timedelta(days=round(days_needed))).isoformat()


def get_period_records(records, days):
    start_day = date.today() - timedelta(days=days - 1)
    filtered = []
    for record in records:
        record_date = parse_iso_date(record.get('check_date'))
        if record_date and record_date >= start_day:
            filtered.append(record)
    return filtered


def summarize_period(records, days, metabolism):
    period_records = get_period_records(records, days)
    weight_records = [record for record in period_records if record.get('weight') is not None]
    start_weight = weight_records[0]['weight'] if weight_records else None
    end_weight = weight_records[-1]['weight'] if weight_records else None
    intake_values = [safe_int(record.get('calorie_intake'), 0) for record in period_records if safe_int(record.get('calorie_intake'), 0) > 0]
    burn_values = [safe_int(record.get('calories'), 0) for record in period_records if safe_int(record.get('calories'), 0) > 0]
    water_values = [safe_int(record.get('water_ml'), 0) for record in period_records if safe_int(record.get('water_ml'), 0) > 0]
    sleep_values = [safe_float(record.get('sleep_hours')) for record in period_records if safe_float(record.get('sleep_hours'))]
    step_values = [safe_int(record.get('steps'), 0) for record in period_records if safe_int(record.get('steps'), 0) > 0]
    workout_days = sum(1 for record in period_records if safe_int(record.get('exercise_duration'), 0) > 0)
    total_workout_minutes = sum(safe_int(record.get('exercise_duration'), 0) for record in period_records)
    macro_values = {
        'protein': [safe_float(record.get('protein_g')) for record in period_records if safe_float(record.get('protein_g'))],
        'carbs': [safe_float(record.get('carbs_g')) for record in period_records if safe_float(record.get('carbs_g'))],
        'fat': [safe_float(record.get('fat_g')) for record in period_records if safe_float(record.get('fat_g'))],
    }
    balance_values = []
    calorie_target = metabolism.get('calorie_target')
    if calorie_target is not None:
        for record in period_records:
            balance_values.append(calorie_target + safe_int(record.get('calories'), 0) - safe_int(record.get('calorie_intake'), 0))

    return {
        'days': days,
        'checkin_days': len(period_records),
        'adherence': round(len(period_records) / days * 100) if days else 0,
        'weight_change': round_or_none((end_weight - start_weight) if start_weight is not None and end_weight is not None else None, 1),
        'avg_calorie_intake': round_or_none(mean(intake_values)) if intake_values else None,
        'avg_calorie_burn': round_or_none(mean(burn_values)) if burn_values else None,
        'avg_water_ml': round_or_none(mean(water_values)) if water_values else None,
        'avg_sleep_hours': round_or_none(mean(sleep_values), 1) if sleep_values else None,
        'avg_steps': round_or_none(mean(step_values)) if step_values else None,
        'avg_balance': round_or_none(mean(balance_values)) if balance_values else None,
        'avg_protein_g': round_or_none(mean(macro_values['protein'])) if macro_values['protein'] else None,
        'avg_carbs_g': round_or_none(mean(macro_values['carbs'])) if macro_values['carbs'] else None,
        'avg_fat_g': round_or_none(mean(macro_values['fat'])) if macro_values['fat'] else None,
        'workout_days': workout_days,
        'total_workout_minutes': total_workout_minutes,
    }


def build_badges(streak, total_days, start_weight, current_weight):
    badges = []
    if streak >= 7:
        badges.append({'icon': '🔥', 'label': f'连续 {streak} 天'})
    if total_days >= 30:
        badges.append({'icon': '📅', 'label': f'累计 {total_days} 天'})
    if start_weight is not None and current_weight is not None and start_weight > current_weight:
        loss_value = round(start_weight - current_weight, 1)
        if loss_value >= 1:
            badges.append({'icon': '⬇️', 'label': f'减重 {loss_value} kg'})
    if not badges:
        badges.append({'icon': '✨', 'label': '建立节奏中'})
    return badges[:4]


def build_reminders(user_name, today_checkin, metabolism):
    reminders = []
    if not today_checkin:
        reminders.append({'level': 'high', 'text': f'{user_name} 今天还没打卡，建议先记录体重和饮食。'})
        return reminders

    if safe_int(today_checkin.get('water_ml'), 0) < 2000:
        remaining = 2000 - safe_int(today_checkin.get('water_ml'), 0)
        reminders.append({'level': 'medium', 'text': f'{user_name} 今日饮水还差 {remaining} ml。'})
    if safe_float(today_checkin.get('sleep_hours'), 0) < 7:
        reminders.append({'level': 'medium', 'text': f'{user_name} 昨晚睡眠不足 7 小时，今晚建议优先补觉。'})
    if safe_int(today_checkin.get('calorie_intake'), 0) == 0:
        reminders.append({'level': 'medium', 'text': f'{user_name} 还没补充饮食数据，热量预算暂时不准确。'})
    if metabolism.get('remaining_today') is not None and metabolism['remaining_today'] < -200:
        reminders.append({'level': 'high', 'text': f'{user_name} 今日已超出热量预算，晚餐建议清淡收口。'})
    return reminders[:3]


def build_insights(weekly_report, metabolism, recent_records):
    insights = []
    avg_sleep = weekly_report.get('avg_sleep_hours')
    avg_water = weekly_report.get('avg_water_ml')
    avg_steps = weekly_report.get('avg_steps')
    avg_intake = weekly_report.get('avg_calorie_intake')
    calorie_target = metabolism.get('calorie_target')
    weight_records = [record for record in recent_records if record.get('weight') is not None]

    if avg_sleep is not None and avg_sleep < 7:
        insights.append('最近平均睡眠偏少，建议先把睡眠拉到 7-8 小时。')
    if avg_water is not None and avg_water < 1800:
        insights.append('饮水偏少，建议白天固定安排 3 次 500 ml 饮水。')
    if avg_steps is not None and avg_steps < 7000:
        insights.append('日均步数偏低，饭后 15 分钟快走最容易执行。')
    if avg_intake is not None and calorie_target is not None and avg_intake > calorie_target + 200:
        insights.append('最近摄入略高于目标，优先检查零食、奶茶和外卖油脂。')
    if len(weight_records) >= 3:
        weight_delta = weight_records[-1]['weight'] - weight_records[0]['weight']
        if metabolism.get('goal_type') == 'fat_loss' and abs(weight_delta) < 0.2:
            insights.append('最近体重进入平台期，可尝试增加步数或微调晚餐碳水。')
    if not insights:
        insights.append('当前节奏不错，继续保持现在的热量和训练安排。')
    return insights[:4]


def get_recipe_recommendations(calorie_target, goal_type):
    per_meal_target = calorie_target / 3 if calorie_target else 480
    ranked = sorted(
        RECIPE_LIBRARY,
        key=lambda recipe: abs(recipe['calories'] - per_meal_target) + (0 if goal_type in recipe['goal_types'] else 80),
    )
    return ranked[:4]


def build_user_stats(db, user_row):
    user = dict(user_row)
    user_id = user['id']
    all_checkins = [
        dict(record)
        for record in db.execute('SELECT * FROM checkins WHERE user_id = ? ORDER BY check_date ASC', (user_id,)).fetchall()
    ]
    today_value = date.today().isoformat()
    today_checkin = next((record for record in all_checkins if record['check_date'] == today_value), None)
    weight_records = [record for record in all_checkins if record.get('weight') is not None]
    current_weight = weight_records[-1]['weight'] if weight_records else None
    start_weight = weight_records[0]['weight'] if weight_records else None
    target_weight = safe_float(user.get('target_weight'))
    streak = calculate_streak(db, user_id)
    total_days = len(all_checkins)
    planning_weight = current_weight if current_weight is not None else target_weight
    metabolism = calculate_metabolism(user, planning_weight, today_checkin)
    bmi_value = calculate_bmi(current_weight, safe_float(user.get('height_cm')))
    progress = get_progress(start_weight, current_weight, target_weight)
    required_weekly_change, days_to_goal = get_required_weekly_change(current_weight, target_weight, user.get('goal_date'))
    projected_goal_date = get_projected_goal_date(get_period_records(all_checkins, 28), target_weight)
    weekly_report = summarize_period(all_checkins, 7, metabolism)
    monthly_report = summarize_period(all_checkins, 30, metabolism)
    reminders = build_reminders(user['name'], today_checkin, metabolism)
    insights = build_insights(weekly_report, metabolism, get_period_records(all_checkins, 14))
    badges = build_badges(streak, total_days, start_weight, current_weight)
    recipes = get_recipe_recommendations(metabolism.get('calorie_target'), user.get('goal_type') or 'fat_loss')

    return {
        'user': user,
        'current_weight': current_weight,
        'start_weight': start_weight,
        'target_weight': target_weight,
        'checked_in_today': today_checkin is not None,
        'today_checkin': today_checkin,
        'streak': streak,
        'total_days': total_days,
        'progress': progress,
        'bmi': {'value': round_or_none(bmi_value, 1), 'category': bmi_category(bmi_value)},
        'metabolism': metabolism,
        'goal': {
            'goal_date': user.get('goal_date'),
            'goal_label': GOAL_LABELS.get(user.get('goal_type'), '减脂'),
            'required_weekly_change': required_weekly_change,
            'days_to_goal': days_to_goal,
            'projected_goal_date': projected_goal_date,
        },
        'weekly_report': weekly_report,
        'monthly_report': monthly_report,
        'reminders': reminders,
        'insights': insights,
        'badges': badges,
        'recipes': recipes,
    }


def build_joint_notifications(stats):
    notifications = []
    checked_in_count = sum(1 for item in stats if item['checked_in_today'])
    if checked_in_count == len(stats) and stats:
        notifications.append({'type': 'team', 'message': '今天全员完成记录，计划执行很稳。'})
    elif checked_in_count > 0:
        notifications.append({'type': 'team', 'message': f'今天已有 {checked_in_count}/{len(stats)} 人完成打卡。'})

    joint_streak = min((item['streak'] for item in stats), default=0)
    if joint_streak >= 7:
        notifications.append({'type': 'milestone', 'message': f'你们已经一起连续坚持 {joint_streak} 天。'})
    return notifications


init_db()

@app.route('/')
def index():
    return render_template('index.html')


@app.route('/api/users', methods=['GET'])
def get_users():
    db = get_db()
    users = [dict(user) for user in db.execute('SELECT * FROM users ORDER BY id').fetchall()]
    db.close()
    return jsonify(users)


@app.route('/api/users/<int:user_id>', methods=['PUT'])
def update_user(user_id):
    data = request.get_json() or {}
    editable_fields = [
        'name', 'avatar_emoji', 'target_weight', 'color_theme', 'sex', 'age',
        'height_cm', 'activity_level', 'goal_type', 'goal_date', 'weekly_goal_rate',
    ]

    db = get_db()
    assignments = []
    values = []
    for field_name in editable_fields:
        if field_name in data:
            assignments.append(f'{field_name} = ?')
            values.append(data[field_name])

    if assignments:
        values.append(user_id)
        db.execute(f"UPDATE users SET {', '.join(assignments)} WHERE id = ?", values)
        db.commit()

    user = db.execute('SELECT * FROM users WHERE id = ?', (user_id,)).fetchone()
    db.close()
    return jsonify(dict_row(user))


@app.route('/api/checkin', methods=['POST'])
def create_checkin():
    data = request.get_json() or {}
    user_id = safe_int(data.get('user_id'))
    if not user_id:
        return jsonify({'error': 'user_id is required'}), 400

    check_date = data.get('check_date') or date.today().isoformat()
    payload = {
        'weight': safe_float(data.get('weight')),
        'exercise_type': data.get('exercise_type', ''),
        'exercise_duration': safe_int(data.get('exercise_duration'), 0),
        'calories': safe_int(data.get('calories'), 0),
        'calorie_intake': safe_int(data.get('calorie_intake'), 0),
        'protein_g': safe_float(data.get('protein_g'), 0),
        'carbs_g': safe_float(data.get('carbs_g'), 0),
        'fat_g': safe_float(data.get('fat_g'), 0),
        'water_ml': safe_int(data.get('water_ml'), 0),
        'sleep_hours': safe_float(data.get('sleep_hours'), 0),
        'steps': safe_int(data.get('steps'), 0),
        'mood': data.get('mood', ''),
        'meals': data.get('meals', ''),
        'note': data.get('note', ''),
    }

    db = get_db()
    try:
        db.execute(
            '''
            INSERT INTO checkins (
                user_id, check_date, weight, exercise_type, exercise_duration,
                calories, calorie_intake, protein_g, carbs_g, fat_g, water_ml,
                sleep_hours, steps, mood, meals, note
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ''',
            (
                user_id,
                check_date,
                payload['weight'],
                payload['exercise_type'],
                payload['exercise_duration'],
                payload['calories'],
                payload['calorie_intake'],
                payload['protein_g'],
                payload['carbs_g'],
                payload['fat_g'],
                payload['water_ml'],
                payload['sleep_hours'],
                payload['steps'],
                payload['mood'],
                payload['meals'],
                payload['note'],
            ),
        )
        status_code = 201
    except sqlite3.IntegrityError:
        db.execute(
            '''
            UPDATE checkins
            SET weight = ?, exercise_type = ?, exercise_duration = ?, calories = ?,
                calorie_intake = ?, protein_g = ?, carbs_g = ?, fat_g = ?,
                water_ml = ?, sleep_hours = ?, steps = ?, mood = ?, meals = ?, note = ?
            WHERE user_id = ? AND check_date = ?
            ''',
            (
                payload['weight'],
                payload['exercise_type'],
                payload['exercise_duration'],
                payload['calories'],
                payload['calorie_intake'],
                payload['protein_g'],
                payload['carbs_g'],
                payload['fat_g'],
                payload['water_ml'],
                payload['sleep_hours'],
                payload['steps'],
                payload['mood'],
                payload['meals'],
                payload['note'],
                user_id,
                check_date,
            ),
        )
        status_code = 200

    db.commit()
    checkin = db.execute('SELECT * FROM checkins WHERE user_id = ? AND check_date = ?', (user_id, check_date)).fetchone()
    db.close()
    return jsonify(dict_row(checkin)), status_code


@app.route('/api/checkins', methods=['GET'])
def get_checkins():
    user_id = request.args.get('user_id')
    start_date = request.args.get('start_date')
    end_date = request.args.get('end_date')

    query = 'SELECT * FROM checkins WHERE 1 = 1'
    params = []
    if user_id:
        query += ' AND user_id = ?'
        params.append(user_id)
    if start_date:
        query += ' AND check_date >= ?'
        params.append(start_date)
    if end_date:
        query += ' AND check_date <= ?'
        params.append(end_date)
    query += ' ORDER BY check_date ASC'

    db = get_db()
    records = [dict(record) for record in db.execute(query, params).fetchall()]
    db.close()
    return jsonify(records)


@app.route('/api/stats', methods=['GET'])
def get_stats():
    db = get_db()
    users = db.execute('SELECT * FROM users ORDER BY id').fetchall()
    stats = [build_user_stats(db, user) for user in users]
    notifications = build_joint_notifications(stats)
    db.close()
    return jsonify({'users': stats, 'notifications': notifications})


@app.route('/api/weight-history', methods=['GET'])
def get_weight_history():
    days = safe_int(request.args.get('days'), 30) or 30
    start_day = (date.today() - timedelta(days=days - 1)).isoformat()

    db = get_db()
    users = db.execute('SELECT * FROM users ORDER BY id').fetchall()
    result = {}
    for user_row in users:
        user = dict(user_row)
        stats = build_user_stats(db, user_row)
        checkins = db.execute(
            '''
            SELECT check_date, weight, calories, calorie_intake, water_ml, sleep_hours
            FROM checkins
            WHERE user_id = ? AND check_date >= ?
            ORDER BY check_date ASC
            ''',
            (user['id'], start_day),
        ).fetchall()

        weight_points = []
        balance_points = []
        health_points = []
        calorie_target = stats['metabolism'].get('calorie_target')
        for record in checkins:
            record_dict = dict(record)
            if record_dict.get('weight') is not None:
                weight_points.append({'date': record_dict['check_date'], 'weight': record_dict['weight']})
            if calorie_target is not None:
                balance_points.append({
                    'date': record_dict['check_date'],
                    'balance': calorie_target + safe_int(record_dict.get('calories'), 0) - safe_int(record_dict.get('calorie_intake'), 0),
                    'intake': safe_int(record_dict.get('calorie_intake'), 0),
                    'burn': safe_int(record_dict.get('calories'), 0),
                })
            health_points.append({
                'date': record_dict['check_date'],
                'water_ml': safe_int(record_dict.get('water_ml'), 0),
                'sleep_hours': safe_float(record_dict.get('sleep_hours'), 0),
            })

        result[str(user['id'])] = {
            'name': user['name'],
            'color_theme': user['color_theme'],
            'weights': weight_points,
            'balance': balance_points,
            'health': health_points,
        }

    db.close()
    return jsonify(result)


@app.route('/api/heatmap', methods=['GET'])
def get_heatmap():
    months = safe_int(request.args.get('months'), 3) or 3
    start_day = (date.today() - timedelta(days=months * 30)).isoformat()
    db = get_db()
    records = [
        dict(record)
        for record in db.execute(
            '''
            SELECT user_id, check_date, exercise_duration, calories, steps
            FROM checkins
            WHERE check_date >= ?
            ORDER BY check_date ASC
            ''',
            (start_day,),
        ).fetchall()
    ]
    db.close()
    return jsonify(records)


@app.route('/api/notifications/<int:user_id>', methods=['GET'])
def get_notifications(user_id):
    db = get_db()
    users = db.execute('SELECT * FROM users ORDER BY id').fetchall()
    user_stats = [build_user_stats(db, user) for user in users]
    db.close()

    current_user = next((item for item in user_stats if item['user']['id'] == user_id), None)
    partner_messages = []
    for item in user_stats:
        if item['user']['id'] == user_id:
            continue
        if item['checked_in_today']:
            partner_messages.append({'type': 'partner', 'message': f"{item['user']['name']} 今天已经完成记录了。"})

    payload = build_joint_notifications(user_stats) + partner_messages
    if current_user:
        payload.extend({'type': 'reminder', 'message': reminder['text']} for reminder in current_user['reminders'])
    return jsonify(payload)


if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
