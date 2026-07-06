"""Seed : cree un compte admin et les modules IA par defaut. Usage : python seed.py"""
from database import Base, SessionLocal, engine
from models import Admin, ModuleIA, Parametre, Utilisateur
from security import hasher_mot_de_passe

Base.metadata.create_all(bind=engine)
db = SessionLocal()

if not db.query(Utilisateur).filter(Utilisateur.email == "admin@mathly.app").first():
    admin_user = Utilisateur(
        nom="Administrateur",
        email="admin@mathly.app",
        mot_de_passe=hasher_mot_de_passe("admin123"),  # A changer immediatement
        niveau_scolaire="recherche",
    )
    db.add(admin_user)
    db.commit()
    db.add(Admin(utilisateur_id=admin_user.id, role="superadmin"))
    db.add(Parametre(utilisateur_id=admin_user.id))
    print("Admin cree : admin@mathly.app / admin123 (changez le mot de passe !)")

if db.query(ModuleIA).count() == 0:
    db.add_all([
        ModuleIA(nom="Gemini 2.5 Flash", fournisseur="google",
                 modele="gemini-2.5-flash", est_actif=True, est_fallback=False),
        ModuleIA(nom="Claude Haiku 4.5", fournisseur="anthropic",
                 modele="claude-haiku-4-5-20251001", est_actif=True, est_fallback=True),
    ])
    print("Modules IA crees : Gemini (principal) + Claude Haiku (fallback)")

db.commit()
db.close()
print("Seed termine.")
