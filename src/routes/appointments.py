from flask import Blueprint, request, jsonify
from flask_login import login_required, current_user
from datetime import datetime
from src.models.database import db, Appointment, ServiceProvider, User, Review

appointments_bp = Blueprint('appointments', __name__)

@appointments_bp.route('/', methods=['POST'])
@login_required
def create_appointment():
    try:
        data = request.get_json()
        
        # Gerekli alanları kontrol et
        required_fields = ['provider_id', 'title', 'appointment_date']
        for field in required_fields:
            if field not in data or not data[field]:
                return jsonify({'error': f'{field} alanı gereklidir'}), 400
        
        # Sağlayıcı kontrolü
        provider = ServiceProvider.query.get(data['provider_id'])
        if not provider:
            return jsonify({'error': 'Hizmet sağlayıcı bulunamadı'}), 404
        
        # Tarih formatını kontrol et
        try:
            appointment_date = datetime.fromisoformat(data['appointment_date'].replace('Z', '+00:00'))
        except ValueError:
            return jsonify({'error': 'Geçersiz tarih formatı'}), 400
        
        # Geçmiş tarih kontrolü
        if appointment_date < datetime.now():
            return jsonify({'error': 'Geçmiş bir tarih için randevu oluşturamazsınız'}), 400
        
        # Yeni randevu oluştur
        appointment = Appointment(
            user_id=current_user.id,
            provider_id=data['provider_id'],
            title=data['title'],
            description=data.get('description', ''),
            appointment_date=appointment_date,
            duration=data.get('duration', 60),
            total_cost=data.get('total_cost')
        )
        
        db.session.add(appointment)
        db.session.commit()
        
        return jsonify({
            'message': 'Randevu başarıyla oluşturuldu',
            'appointment': {
                'id': appointment.id,
                'title': appointment.title,
                'appointment_date': appointment.appointment_date.isoformat(),
                'status': appointment.status
            }
        }), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500

@appointments_bp.route('/', methods=['GET'])
@login_required
def get_appointments():
    try:
        # Kullanıcı tipine göre randevuları getir
        if current_user.user_type == 'provider':
            # Sağlayıcı ise kendi randevularını getir
            provider = ServiceProvider.query.filter_by(user_id=current_user.id).first()
            if not provider:
                return jsonify({'appointments': []}), 200
            
            appointments = Appointment.query.filter_by(provider_id=provider.id).join(User).all()
        else:
            # Müşteri ise kendi randevularını getir
            appointments = Appointment.query.filter_by(user_id=current_user.id).join(ServiceProvider).join(User).all()
        
        return jsonify({
            'appointments': [{
                'id': apt.id,
                'title': apt.title,
                'description': apt.description,
                'appointment_date': apt.appointment_date.isoformat(),
                'duration': apt.duration,
                'status': apt.status,
                'total_cost': float(apt.total_cost) if apt.total_cost else None,
                'created_at': apt.created_at.isoformat(),
                'provider': {
                    'id': apt.provider.id,
                    'business_name': apt.provider.business_name,
                    'user': {
                        'full_name': apt.provider.user.full_name,
                        'phone': apt.provider.user.phone
                    }
                } if current_user.user_type != 'provider' else None,
                'customer': {
                    'full_name': apt.user.full_name,
                    'phone': apt.user.phone
                } if current_user.user_type == 'provider' else None
            } for apt in appointments]
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@appointments_bp.route('/<int:appointment_id>', methods=['PUT'])
@login_required
def update_appointment_status(appointment_id):
    try:
        data = request.get_json()
        
        appointment = Appointment.query.get(appointment_id)
        if not appointment:
            return jsonify({'error': 'Randevu bulunamadı'}), 404
        
        # Yetki kontrolü
        provider = ServiceProvider.query.filter_by(user_id=current_user.id).first()
        if not (appointment.user_id == current_user.id or 
                (provider and appointment.provider_id == provider.id)):
            return jsonify({'error': 'Bu randevuyu güncelleme yetkiniz yok'}), 403
        
        # Durumu güncelle
        if 'status' in data:
            valid_statuses = ['pending', 'confirmed', 'completed', 'cancelled']
            if data['status'] in valid_statuses:
                appointment.status = data['status']
                appointment.updated_at = datetime.utcnow()
                
                db.session.commit()
                
                return jsonify({
                    'message': 'Randevu durumu güncellendi',
                    'appointment': {
                        'id': appointment.id,
                        'status': appointment.status,
                        'updated_at': appointment.updated_at.isoformat()
                    }
                }), 200
            else:
                return jsonify({'error': 'Geçersiz durum'}), 400
        
        return jsonify({'error': 'Güncellenecek alan belirtilmedi'}), 400
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500

@appointments_bp.route('/<int:appointment_id>/review', methods=['POST'])
@login_required
def create_review(appointment_id):
    try:
        data = request.get_json()
        
        appointment = Appointment.query.get(appointment_id)
        if not appointment:
            return jsonify({'error': 'Randevu bulunamadı'}), 404
        
        # Sadece randevu sahibi yorum yapabilir
        if appointment.user_id != current_user.id:
            return jsonify({'error': 'Bu randevu için yorum yapma yetkiniz yok'}), 403
        
        # Randevu tamamlanmış olmalı
        if appointment.status != 'completed':
            return jsonify({'error': 'Sadece tamamlanmış randevular için yorum yapabilirsiniz'}), 400
        
        # Daha önce yorum yapılmış mı kontrol et
        existing_review = Review.query.filter_by(
            user_id=current_user.id,
            provider_id=appointment.provider_id,
            appointment_id=appointment_id
        ).first()
        
        if existing_review:
            return jsonify({'error': 'Bu randevu için zaten yorum yapmışsınız'}), 400
        
        # Gerekli alanları kontrol et
        if 'rating' not in data or not isinstance(data['rating'], int) or data['rating'] < 1 or data['rating'] > 5:
            return jsonify({'error': 'Geçerli bir puan (1-5) vermelisiniz'}), 400
        
        # Yeni yorum oluştur
        review = Review(
            user_id=current_user.id,
            provider_id=appointment.provider_id,
            appointment_id=appointment_id,
            rating=data['rating'],
            comment=data.get('comment', '')
        )
        
        db.session.add(review)
        
        # Sağlayıcının ortalama puanını güncelle
        provider = ServiceProvider.query.get(appointment.provider_id)
        all_reviews = Review.query.filter_by(provider_id=appointment.provider_id).all()
        total_rating = sum([r.rating for r in all_reviews]) + data['rating']
        total_count = len(all_reviews) + 1
        
        provider.rating = round(total_rating / total_count, 1)
        provider.total_reviews = total_count
        
        db.session.commit()
        
        return jsonify({
            'message': 'Yorum başarıyla eklendi',
            'review': {
                'id': review.id,
                'rating': review.rating,
                'comment': review.comment,
                'created_at': review.created_at.isoformat()
            }
        }), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500

