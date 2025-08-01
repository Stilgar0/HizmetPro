from flask import Blueprint, request, jsonify
from flask_login import login_required, current_user
from src.models.database import db, ServiceCategory, ServiceProvider, User, Review

services_bp = Blueprint('services', __name__)

@services_bp.route('/categories', methods=['GET'])
def get_categories():
    try:
        categories = ServiceCategory.query.all()
        return jsonify({
            'categories': [{
                'id': cat.id,
                'name': cat.name,
                'description': cat.description,
                'icon': cat.icon
            } for cat in categories]
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@services_bp.route('/providers', methods=['GET'])
def get_providers():
    try:
        category_id = request.args.get('category_id')
        
        query = ServiceProvider.query.join(User).filter(ServiceProvider.is_verified == True)
        
        if category_id:
            query = query.filter(ServiceProvider.category_id == category_id)
        
        providers = query.all()
        
        return jsonify({
            'providers': [{
                'id': provider.id,
                'business_name': provider.business_name,
                'description': provider.description,
                'experience_years': provider.experience_years,
                'hourly_rate': float(provider.hourly_rate) if provider.hourly_rate else None,
                'rating': provider.rating,
                'total_reviews': provider.total_reviews,
                'category': {
                    'id': provider.category.id,
                    'name': provider.category.name,
                    'icon': provider.category.icon
                },
                'user': {
                    'full_name': provider.user.full_name,
                    'phone': provider.user.phone
                }
            } for provider in providers]
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@services_bp.route('/providers/<int:provider_id>', methods=['GET'])
def get_provider_detail(provider_id):
    try:
        provider = ServiceProvider.query.join(User).filter(
            ServiceProvider.id == provider_id,
            ServiceProvider.is_verified == True
        ).first()
        
        if not provider:
            return jsonify({'error': 'Hizmet sağlayıcı bulunamadı'}), 404
        
        # Son yorumları al
        reviews = Review.query.filter_by(provider_id=provider_id).join(User).limit(10).all()
        
        return jsonify({
            'provider': {
                'id': provider.id,
                'business_name': provider.business_name,
                'description': provider.description,
                'experience_years': provider.experience_years,
                'hourly_rate': float(provider.hourly_rate) if provider.hourly_rate else None,
                'rating': provider.rating,
                'total_reviews': provider.total_reviews,
                'availability': provider.availability,
                'category': {
                    'id': provider.category.id,
                    'name': provider.category.name,
                    'icon': provider.category.icon
                },
                'user': {
                    'full_name': provider.user.full_name,
                    'phone': provider.user.phone,
                    'address': provider.user.address
                }
            },
            'reviews': [{
                'id': review.id,
                'rating': review.rating,
                'comment': review.comment,
                'created_at': review.created_at.isoformat(),
                'user': {
                    'full_name': review.user.full_name
                }
            } for review in reviews]
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@services_bp.route('/become-provider', methods=['POST'])
@login_required
def become_provider():
    try:
        data = request.get_json()
        
        # Zaten sağlayıcı mı kontrol et
        existing_provider = ServiceProvider.query.filter_by(user_id=current_user.id).first()
        if existing_provider:
            return jsonify({'error': 'Zaten bir hizmet sağlayıcısınız'}), 400
        
        # Gerekli alanları kontrol et
        required_fields = ['category_id', 'business_name', 'description']
        for field in required_fields:
            if field not in data or not data[field]:
                return jsonify({'error': f'{field} alanı gereklidir'}), 400
        
        # Kategori kontrolü
        category = ServiceCategory.query.get(data['category_id'])
        if not category:
            return jsonify({'error': 'Geçersiz kategori'}), 400
        
        # Yeni sağlayıcı oluştur
        provider = ServiceProvider(
            user_id=current_user.id,
            category_id=data['category_id'],
            business_name=data['business_name'],
            description=data['description'],
            experience_years=data.get('experience_years', 0),
            hourly_rate=data.get('hourly_rate'),
            availability=data.get('availability', '{}')
        )
        
        db.session.add(provider)
        
        # Kullanıcı tipini güncelle
        current_user.user_type = 'provider'
        
        db.session.commit()
        
        return jsonify({
            'message': 'Hizmet sağlayıcı başvurunuz alındı. Onay bekliyor.',
            'provider_id': provider.id
        }), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500

@services_bp.route('/my-provider-profile', methods=['GET'])
@login_required
def get_my_provider_profile():
    try:
        provider = ServiceProvider.query.filter_by(user_id=current_user.id).first()
        
        if not provider:
            return jsonify({'error': 'Hizmet sağlayıcı profili bulunamadı'}), 404
        
        return jsonify({
            'provider': {
                'id': provider.id,
                'business_name': provider.business_name,
                'description': provider.description,
                'experience_years': provider.experience_years,
                'hourly_rate': float(provider.hourly_rate) if provider.hourly_rate else None,
                'rating': provider.rating,
                'total_reviews': provider.total_reviews,
                'availability': provider.availability,
                'is_verified': provider.is_verified,
                'category': {
                    'id': provider.category.id,
                    'name': provider.category.name,
                    'icon': provider.category.icon
                }
            }
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

