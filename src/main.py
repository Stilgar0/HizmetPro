import os
import sys
# DON'T CHANGE THIS !!!
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from flask import Flask, send_from_directory
from flask_cors import CORS
from flask_login import LoginManager
from src.models.database import db, User
from src.routes.auth import auth_bp
from src.routes.services import services_bp
from src.routes.appointments import appointments_bp
from src.routes.chat import chat_bp

app = Flask(__name__, static_folder=os.path.join(os.path.dirname(__file__), 'static'))
app.config['SECRET_KEY'] = 'asdf#FGSgvasgf$5$WGT'

# CORS ayarları
CORS(app, origins="*")

# Login Manager
login_manager = LoginManager()
login_manager.init_app(app)
login_manager.login_view = 'auth.login'

@login_manager.user_loader
def load_user(user_id):
    return User.query.get(int(user_id))

# Blueprint'leri kaydet
app.register_blueprint(auth_bp, url_prefix='/api/auth')
app.register_blueprint(services_bp, url_prefix='/api/services')
app.register_blueprint(appointments_bp, url_prefix='/api/appointments')
app.register_blueprint(chat_bp, url_prefix='/api/chat')

# MySQL veritabanı yapılandırması (production için MySQL kullanılabilir)
# app.config['SQLALCHEMY_DATABASE_URI'] = 'mysql://root:password123@localhost/modern_service_platform'
app.config['SQLALCHEMY_DATABASE_URI'] = f"sqlite:///{os.path.join(os.path.dirname(__file__), 'database', 'app.db')}"
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
db.init_app(app)

with app.app_context():
    db.create_all()
    
    # Varsayılan hizmet kategorilerini ekle
    from src.models.database import ServiceCategory
    if ServiceCategory.query.count() == 0:
        categories = [
            ServiceCategory(name='Boya Hizmetleri', description='İç ve dış cephe boyama hizmetleri', icon='fas fa-paint-brush'),
            ServiceCategory(name='Temizlik Hizmetleri', description='Ev, ofis ve inşaat sonrası temizlik', icon='fas fa-broom'),
            ServiceCategory(name='Nakliyat Hizmetleri', description='Evden eve ve ofis taşımacılığı', icon='fas fa-truck'),
            ServiceCategory(name='Elektrik Hizmetleri', description='Elektrik tesisatı ve arıza giderme', icon='fas fa-bolt'),
            ServiceCategory(name='Tesisatçı Hizmetleri', description='Su tesisatı ve kombi bakımı', icon='fas fa-wrench'),
            ServiceCategory(name='Mantolama Hizmetleri', description='Bina dış cephe mantolama ve izolasyon', icon='fas fa-building')
        ]
        for category in categories:
            db.session.add(category)
        db.session.commit()

@app.route('/', defaults={'path': ''})
@app.route('/<path:path>')
def serve(path):
    static_folder_path = app.static_folder
    if static_folder_path is None:
            return "Static folder not configured", 404

    if path != "" and os.path.exists(os.path.join(static_folder_path, path)):
        return send_from_directory(static_folder_path, path)
    else:
        index_path = os.path.join(static_folder_path, 'index.html')
        if os.path.exists(index_path):
            return send_from_directory(static_folder_path, 'index.html')
        else:
            return "index.html not found", 404


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
