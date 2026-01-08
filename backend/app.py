# app.py
# ProTodo Backend v1.1 (Development Build)
# Features: Dynamic Reminders (30/60m), SMS Placeholder, Timezone Awareness

from flask import Flask, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from config import Config
from models import db, User, Todo
from auth import auth_bp
from todos import todos_bp
from mailer import send_reminder_email
from datetime import datetime, timezone, timedelta
from flask_apscheduler import APScheduler

def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    # Allow CORS for local development
    CORS(app, origins=["*"], supports_credentials=True)

    db.init_app(app)
    jwt = JWTManager(app)

    # Register Blueprints
    app.register_blueprint(auth_bp, url_prefix='/api')
    app.register_blueprint(todos_bp, url_prefix='/api')

    @app.route('/')
    def home():
        return "ProTodo Backend v1.1 (Dev) is Running!"

    # === [v1.1] ADVANCED SCHEDULER ===
    scheduler = APScheduler()
    scheduler.init_app(app)

    # Run every 1 minute to check for ANY tasks falling into their specific reminder window
    @scheduler.task('interval', id='check_reminders', minutes=1)
    def check_due_reminders():
        with app.app_context():
            now = datetime.now(timezone.utc)
            
            # Optimization: Only look at tasks due in the next 24 hours
            # This prevents loading millions of old or far-future tasks
            lookahead_limit = now + timedelta(hours=24)
            
            # Fetch pending tasks that haven't been notified yet
            active_todos = Todo.query.filter(
                Todo.due_date <= lookahead_limit,
                Todo.due_date >= now,
                Todo.completed == False,
                Todo.reminder_sent == False
            ).all()

            if active_todos:
                print(f"[{now}] 🔍 Scanning {len(active_todos)} active tasks for reminders...")

            for todo in active_todos:
                # Calculate how many minutes exist between NOW and Due Date
                time_remaining = todo.due_date - now
                minutes_remaining = time_remaining.total_seconds() / 60

                # Check if we are inside the user's custom notification window (e.g. 30 mins)
                # We add a buffer of +1 minute to ensure we catch it even if the scheduler ticks slightly late
                if minutes_remaining <= (todo.reminder_minutes + 1):
                    
                    user = db.session.get(User, todo.user_id)
                    if not user: continue

                    # === TIMEZONE CONVERSION ===
                    # Convert UTC database time to Local Machine time (since we are testing locally)
                    # In production, this would use user.timezone
                    local_due_date = todo.due_date.replace(tzinfo=timezone.utc).astimezone()
                    
                    formatted_time = local_due_date.strftime('%Y-%m-%d %H:%M')
                    
                    # 1. Send Email
                    if user.email:
                        print(f"📧 Sending Email to {user.email} (Due: {formatted_time})")
                        send_reminder_email(user.email, todo.title, formatted_time)
                    
                    # 2. [v1.1] SMS Alert (Placeholder)
                    if user.phone:
                        # In v1.2, integrate Twilio or Termii here
                        print(f"📱 [SMS SIMULATION] To {user.phone}: Task '{todo.title}' is due in {int(minutes_remaining)} mins!")

                    # Mark as sent so we don't spam
                    todo.reminder_sent = True
                    db.session.commit()

    # Start Scheduler safely
    try:
        scheduler.start()
    except Exception:
        pass

    # Create Tables automatically (since you deleted the DB)
    with app.app_context():
        try:
            db.create_all()
            print("💾 v1.1 Database Schema Created Successfully!")
        except Exception as e:
            print(f"⚠️ Database check skipped: {e}")

    return app

if __name__ == '__main__':
    app = create_app()
    app.run(port=5000, debug=True)