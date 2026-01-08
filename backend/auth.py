# backend/auth.py
# ProTodo v1.1 - Profile Image Upload & Priority

import os
from flask import Blueprint, request, jsonify, current_app, url_for
from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity
from werkzeug.utils import secure_filename
from models import db, User

auth_bp = Blueprint('auth', __name__)

ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif'}

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

@auth_bp.route('/signup', methods=['POST'])
def signup():
    data = request.get_json()
    if User.query.filter_by(email=data['email']).first():
        return jsonify({"message": "Email taken"}), 400
    
    user = User(email=data['email'], name=data.get('name', ''))
    user.set_password(data['password'])
    db.session.add(user)
    db.session.commit()
    return jsonify({"message": "Created"}), 201

@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.get_json()
    user = User.query.filter_by(email=data['email']).first()
    
    if user and user.check_password(data['password']):
        token = create_access_token(identity=str(user.id))
        
        # Ensure avatar is a full URL or default
        avatar_url = user.avatar
        if avatar_url and not avatar_url.startswith('http'):
            # If it's a local file, prepend the server address (for dev)
            avatar_url = f"http://127.0.0.1:5000{user.avatar}"

        return jsonify({
            "token": token,
            "user": {
                "name": user.name,
                "nickname": user.nickname,
                "avatar": avatar_url, 
                "email": user.email,
                "phone": user.phone,
                "timezone": user.timezone
            }
        })
    return jsonify({"message": "Invalid credentials"}), 401

@auth_bp.route('/profile', methods=['PUT'])
@jwt_required()
def update_profile():
    user_id = int(get_jwt_identity())
    user = db.session.get(User, user_id)
    if not user: return jsonify({"message": "User not found"}), 404
    
    # Handle Text Data (Form Data comes as strings)
    if 'name' in request.form: user.name = request.form['name']
    if 'nickname' in request.form: user.nickname = request.form['nickname']
    if 'phone' in request.form: user.phone = request.form['phone']
    if 'timezone' in request.form: user.timezone = request.form['timezone']
    
    # Handle Password
    if 'new_password' in request.form and request.form['new_password']:
        user.set_password(request.form['new_password'])

    # === HANDLE AVATAR UPLOAD ===
    if 'avatar' in request.files:
        file = request.files['avatar']
        if file and allowed_file(file.filename):
            filename = secure_filename(f"user_{user_id}_{file.filename}")
            
            # Save to backend/static/avatars
            save_dir = os.path.join(current_app.root_path, 'static', 'avatars')
            os.makedirs(save_dir, exist_ok=True)
            
            file.save(os.path.join(save_dir, filename))
            
            # Save the relative path to DB
            user.avatar = f"/static/avatars/{filename}"

    db.session.commit()
    
    # Return updated avatar URL
    full_avatar_url = f"http://127.0.0.1:5000{user.avatar}" if user.avatar else None
    return jsonify({"message": "Profile updated", "avatar": full_avatar_url})













# from flask import Blueprint, request, jsonify
# from flask_jwt_extended import create_access_token
# from models import db, User

# auth_bp = Blueprint('auth', __name__)

# @auth_bp.route('/signup', methods=['POST'])
# def signup():
#     data = request.get_json()
#     email = data.get('email')
#     password = data.get('password')
#     name = data.get('name', '')

#     if not email or not password:
#         return jsonify({"message": "Email and password required"}), 400

#     if User.query.filter_by(email=email).first():
#         return jsonify({"message": "Email already exists"}), 400

#     user = User(email=email, name=name)
#     user.set_password(password)
#     db.session.add(user)
#     db.session.commit()

#     return jsonify({"message": "User created successfully"}), 201

# @auth_bp.route('/login', methods=['POST'])
# def login():
#     data = request.get_json()
#     email = data.get('email')
#     password = data.get('password')

#     user = User.query.filter_by(email=email).first()
#     if user and user.check_password(password):
#         # === FIXED: Convert ID to string (str) ===
#         # JWT requires the identity to be a string, not an integer
#         token = create_access_token(identity=str(user.id))
        
#         return jsonify({
#             "token": token, 
#             "user": {"id": user.id, "email": user.email, "name": user.name}
#         })

#     return jsonify({"message": "Invalid credentials"}), 401
