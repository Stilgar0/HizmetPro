from flask import Blueprint, request, jsonify
from flask_login import login_required, current_user
from datetime import datetime
from src.models.database import db, ChatMessage, SupportTicket

chat_bp = Blueprint('chat', __name__)

@chat_bp.route('/messages', methods=['GET'])
@login_required
def get_messages():
    try:
        # Kullanıcının chat mesajlarını getir
        messages = ChatMessage.query.filter_by(user_id=current_user.id).order_by(ChatMessage.created_at.asc()).all()
        
        return jsonify({
            'messages': [{
                'id': msg.id,
                'message': msg.message,
                'is_from_support': msg.is_from_support,
                'created_at': msg.created_at.isoformat(),
                'read_at': msg.read_at.isoformat() if msg.read_at else None
            } for msg in messages]
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@chat_bp.route('/messages', methods=['POST'])
@login_required
def send_message():
    try:
        data = request.get_json()
        
        if not data.get('message'):
            return jsonify({'error': 'Mesaj içeriği gereklidir'}), 400
        
        # Yeni mesaj oluştur
        message = ChatMessage(
            user_id=current_user.id,
            message=data['message'],
            is_from_support=False
        )
        
        db.session.add(message)
        db.session.commit()
        
        # Otomatik yanıt (basit chatbot)
        auto_response = generate_auto_response(data['message'])
        if auto_response:
            support_message = ChatMessage(
                user_id=current_user.id,
                message=auto_response,
                is_from_support=True
            )
            db.session.add(support_message)
            db.session.commit()
        
        return jsonify({
            'message': 'Mesaj gönderildi',
            'chat_message': {
                'id': message.id,
                'message': message.message,
                'created_at': message.created_at.isoformat()
            }
        }), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500

@chat_bp.route('/support-tickets', methods=['GET'])
@login_required
def get_support_tickets():
    try:
        tickets = SupportTicket.query.filter_by(user_id=current_user.id).order_by(SupportTicket.created_at.desc()).all()
        
        return jsonify({
            'tickets': [{
                'id': ticket.id,
                'subject': ticket.subject,
                'description': ticket.description,
                'status': ticket.status,
                'priority': ticket.priority,
                'created_at': ticket.created_at.isoformat(),
                'updated_at': ticket.updated_at.isoformat()
            } for ticket in tickets]
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@chat_bp.route('/support-tickets', methods=['POST'])
@login_required
def create_support_ticket():
    try:
        data = request.get_json()
        
        # Gerekli alanları kontrol et
        required_fields = ['subject', 'description']
        for field in required_fields:
            if field not in data or not data[field]:
                return jsonify({'error': f'{field} alanı gereklidir'}), 400
        
        # Yeni destek talebi oluştur
        ticket = SupportTicket(
            user_id=current_user.id,
            subject=data['subject'],
            description=data['description'],
            priority=data.get('priority', 'medium')
        )
        
        db.session.add(ticket)
        db.session.commit()
        
        return jsonify({
            'message': 'Destek talebi oluşturuldu',
            'ticket': {
                'id': ticket.id,
                'subject': ticket.subject,
                'status': ticket.status,
                'created_at': ticket.created_at.isoformat()
            }
        }), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500

@chat_bp.route('/messages/<int:message_id>/read', methods=['PUT'])
@login_required
def mark_message_read(message_id):
    try:
        message = ChatMessage.query.filter_by(id=message_id, user_id=current_user.id).first()
        
        if not message:
            return jsonify({'error': 'Mesaj bulunamadı'}), 404
        
        if not message.read_at:
            message.read_at = datetime.utcnow()
            db.session.commit()
        
        return jsonify({'message': 'Mesaj okundu olarak işaretlendi'}), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500

def generate_auto_response(user_message):
    """Basit otomatik yanıt üretici"""
    message_lower = user_message.lower()
    
    # Sık sorulan sorular için otomatik yanıtlar
    if any(word in message_lower for word in ['merhaba', 'selam', 'hello', 'hi']):
        return "Merhaba! Size nasıl yardımcı olabilirim? Hizmetlerimiz hakkında sorularınızı yanıtlamaktan memnuniyet duyarım."
    
    elif any(word in message_lower for word in ['randevu', 'appointment']):
        return "Randevu oluşturmak için hizmet kategorilerinden birini seçip, uygun bir hizmet sağlayıcısını bulabilirsiniz. Daha detaylı yardım için destek talebinde bulunabilirsiniz."
    
    elif any(word in message_lower for word in ['fiyat', 'ücret', 'price', 'cost']):
        return "Fiyatlar hizmet sağlayıcılarına göre değişiklik gösterir. Her sağlayıcının profilinde saatlik ücret bilgisi bulunmaktadır. Kesin fiyat için doğrudan sağlayıcı ile iletişime geçebilirsiniz."
    
    elif any(word in message_lower for word in ['problem', 'sorun', 'şikayet']):
        return "Yaşadığınız sorunu çözmek için elimden geleni yapacağım. Lütfen sorununuzu detaylı bir şekilde açıklayın veya destek talebi oluşturun."
    
    elif any(word in message_lower for word in ['teşekkür', 'thanks', 'thank you']):
        return "Rica ederim! Size yardımcı olabildiğim için mutluyum. Başka sorularınız varsa çekinmeden sorabilirsiniz."
    
    else:
        return "Mesajınızı aldım. En kısa sürede size dönüş yapacağım. Acil durumlar için destek talebi oluşturabilirsiniz."

