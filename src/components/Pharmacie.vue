<script setup>
import { ref, onMounted, watch } from 'vue';
import { pharmacieApi } from '../services/api';

const medicaments = ref([]);
const recherche = ref('');
const afficherForm = ref(false);
const medicamentEnCours = ref(null);
const chargement = ref(false);
const message = ref('');
const typeMessage = ref('success'); // success ou error

// Clé ID détectée automatiquement
const idKey = ref('reference');

const formData = ref({
  denomination: '',
  formepharmaceutique: '',
  qte: 0,
  photo: '',
  prixUnitaire: 0,
  unitesCommandees: 0,
  niveauDeReappro: 10,
  indisponible: false,
  categorieCode: 1,
});

onMounted(() => {
  chargerMedicaments();
});

watch(recherche, () => {
  chargerMedicaments();
});

async function chargerMedicaments() {
  chargement.value = true;
  try {
    medicaments.value = await pharmacieApi.getMedicaments(recherche.value);

    // Détecter automatiquement la clé ID
    if (medicaments.value.length > 0) {
      if ('reference' in medicaments.value[0]) {
        idKey.value = 'reference';
      } else if ('id' in medicaments.value[0]) {
        idKey.value = 'id';
      }
    }

    message.value = '';
  } catch (error) {
    afficherMessage('Erreur lors du chargement des médicaments', 'error');
    console.error(error);
  } finally {
    chargement.value = false;
  }
}

function afficherMessage(texte, type = 'success') {
  message.value = texte;
  typeMessage.value = type;
  setTimeout(() => {
    message.value = '';
  }, 3500);
}

function ouvrirFormulaire(medicament = null) {
  if (medicament) {
    medicamentEnCours.value = medicament;
    formData.value = {
      denomination: medicament.nom,
      formepharmaceutique: medicament.quantiteParUnite,
      qte: medicament.unitesEnStock,
      photo: medicament.imageURL,
      prixUnitaire: medicament.prixUnitaire,
      unitesCommandees: medicament.unitesCommandees || 0,
      niveauDeReappro: medicament.niveauDeReappro || 10,
      indisponible: medicament.indisponible || false,
      categorieCode: 1,
    };
  } else {
    medicamentEnCours.value = null;
    formData.value = {
      denomination: '',
      formepharmaceutique: '',
      qte: 0,
      photo: '',
      prixUnitaire: 0,
      unitesCommandees: 0,
      niveauDeReappro: 10,
      indisponible: false,
      categorieCode: 1,
    };
  }
  afficherForm.value = true;
}

function fermerFormulaire() {
  afficherForm.value = false;
  medicamentEnCours.value = null;
}

const handleFileUpload = (event) => {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    formData.value.photo = reader.result; // BASE64
  };
  reader.readAsDataURL(file);
};

async function sauvegarder() {
  chargement.value = true;
  try {
    const currentId = medicamentEnCours.value
      ? medicamentEnCours.value[idKey.value]
      : null;

    if (currentId) {
      await pharmacieApi.modifierMedicament({
        id: currentId,
        denomination: formData.value.denomination,
        formepharmaceutique: formData.value.formepharmaceutique,
        qte: formData.value.qte,
        photo: formData.value.photo,
        prixUnitaire: formData.value.prixUnitaire,
        unitesCommandees: formData.value.unitesCommandees,
        niveauDeReappro: formData.value.niveauDeReappro,
        indisponible: formData.value.indisponible,
      });
      afficherMessage(' Médicament modifié avec succès', 'success');
    } else {
      await pharmacieApi.ajouterMedicament(formData.value);
      afficherMessage(' Médicament ajouté avec succès', 'success');
    }

    await chargerMedicaments();
    fermerFormulaire();
  } catch (error) {
    afficherMessage(error.message, 'error');
    console.error(error);
  } finally {
    chargement.value = false;
  }
}

async function supprimerMedicament(med) {
  const currentId = med[idKey.value];
  if (!currentId) {
    afficherMessage('Impossible : ID introuvable', 'error');
    return;
  }

  if (
    !confirm('Êtes-vous sûr de vouloir supprimer ce médicament ?\n\n' + med.nom)
  ) {
    return;
  }

  chargement.value = true;
  try {
    await pharmacieApi.supprimerMedicament(currentId);
    afficherMessage(' Médicament supprimé avec succès', 'success');
    await chargerMedicaments();
  } catch (error) {
    afficherMessage(error.message, 'error');
    console.error(error);
  } finally {
    chargement.value = false;
  }
}

async function ajouterStock(med) {
  try {
    await pharmacieApi.ajouterQuantite(med[idKey.value], med.unitesEnStock);
    await chargerMedicaments();
  } catch (error) {
    afficherMessage(' Erreur augmentation stock', 'error');
    console.error(error);
  }
}

async function retirerStock(med) {
  if (med.unitesEnStock > 0) {
    try {
      await pharmacieApi.retirerQuantite(med[idKey.value], med.unitesEnStock);
      await chargerMedicaments();
    } catch (error) {
      afficherMessage(' Erreur diminution stock', 'error');
      console.error(error);
    }
  }
}
</script>

<template>
  <div class="pharmacie">
    <header class="header">
      <h1>🏥 Gestion de Pharmacie</h1>
    </header>

    <div class="container">
      <!-- Message d'alerte -->
      <div
        v-if="message"
        class="message"
        :class="{
          'message-success': typeMessage === 'success',
          'message-error': typeMessage === 'error',
        }"
      >
        {{ message }}
      </div>

      <!-- Barre de recherche et actions -->
      <div class="barre-actions">
        <input
          v-model="recherche"
          type="text"
          placeholder=" Rechercher un médicament..."
          class="recherche"
          :disabled="chargement"
        />
        <button
          @click="ouvrirFormulaire()"
          class="btn btn-ajouter"
          :disabled="chargement"
        >
          + Ajouter
        </button>
      </div>

      <!-- État de chargement -->
      <div v-if="chargement" class="chargement">⏳ Chargement...</div>

      <!-- Liste vide -->
      <div v-else-if="medicaments.length === 0" class="vide">
        Aucun médicament trouvé
      </div>

      <!-- Liste des médicaments -->
      <div class="liste-medicaments">
        <div
          v-for="med in medicaments"
          :key="med[idKey]"
          class="medicament-card"
        >
          <!-- Photo -->
          <div class="med-photo">
            <img
              v-if="med.imageURL"
              :src="med.imageURL"
              :alt="med.nom"
              @error="
                $event.target.src =
                  'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=400'
              "
            />
            <div v-else class="no-image"></div>
          </div>

          <!-- Informations -->
          <div class="med-info">
            <h3>{{ med.nom }}</h3>
            <p class="forme">{{ med.quantiteParUnite }}</p>
            <p class="stock">
              Stock: <strong>{{ med.unitesEnStock }}</strong>
            </p>
            <p class="prix">{{ (med.prixUnitaire || 0).toFixed(2) }} €</p>
          </div>

          <!-- Actions -->
          <div class="med-actions">
            <button
              @click="retirerStock(med)"
              class="btn btn-action btn-moins"
              :disabled="chargement || med.unitesEnStock === 0"
              title="Retirer 1 unité"
            >
              -
            </button>
            <button
              @click="ajouterStock(med)"
              class="btn btn-action btn-plus"
              :disabled="chargement"
              title="Ajouter 1 unité"
            >
              +
            </button>
            <button
              @click="ouvrirFormulaire(med)"
              class="btn btn-action btn-modifier"
              :disabled="chargement"
              title="Modifier"
            >
              Éditer
            </button>
            <button
              @click="supprimerMedicament(med)"
              class="btn btn-action btn-supprimer"
              :disabled="chargement"
              title="Supprimer"
            >
              Supprimer
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal - Formulaire d'ajout/modification -->
    <div v-if="afficherForm" class="modal" @click.self="fermerFormulaire()">
      <div class="modal-content">
        <button class="btn-close" @click="fermerFormulaire()">✕</button>
        <h2>
          {{
            medicamentEnCours ? ' Modifier Médicament' : ' Ajouter Médicament'
          }}
        </h2>

        <form @submit.prevent="sauvegarder" class="form">
          <div class="form-group">
            <label for="denomination">Dénomination *</label>
            <input
              id="denomination"
              v-model="formData.denomination"
              type="text"
              placeholder="Nom du médicament"
              required
              :disabled="chargement"
            />
          </div>

          <div class="form-group">
            <label for="forme">Forme Pharmaceutique *</label>
            <input
              id="forme"
              v-model="formData.formepharmaceutique"
              type="text"
              placeholder="Ex: Comprimé, Sirop..."
              required
              :disabled="chargement"
            />
          </div>

          <div class="form-row">
            <div class="form-group">
              <label for="qte">Quantité *</label>
              <input
                id="qte"
                v-model.number="formData.qte"
                type="number"
                min="0"
                placeholder="0"
                required
                :disabled="chargement"
              />
            </div>

            <div class="form-group">
              <label for="prix">Prix Unitaire (€) *</label>
              <input
                id="prix"
                v-model.number="formData.prixUnitaire"
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                :disabled="chargement"
              />
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label for="reappro">Niveau de Réappro</label>
              <input
                id="reappro"
                v-model.number="formData.niveauDeReappro"
                type="number"
                min="0"
                placeholder="10"
                :disabled="chargement"
              />
            </div>

            <div class="form-group">
              <label for="categorie">Catégorie</label>
              <select
                id="categorie"
                v-model.number="formData.categorieCode"
                :disabled="chargement"
              >
                <option value="1">Antalgiques et Antipyrétiques</option>
                <option value="2">Anti-inflammatoires</option>
                <option value="3">Antibiotiques</option>
                <option value="4">Antihypertenseurs</option>
                <option value="5">Antidiabétiques</option>
                <option value="6">Antihistaminiques</option>
                <option value="7">Vitamines et Compléments</option>
                <option value="8">Médicaments Cardiovasculaires</option>
                <option value="9">Médicaments Gastro-intestinaux</option>
                <option value="10">Médicaments Respiratoires</option>
              </select>
            </div>
          </div>

          <div class="form-group">
            <label for="photo">Photo du Médicament</label>
            <input
              id="photo"
              type="file"
              accept="image/*"
              @change="handleFileUpload"
              :disabled="chargement"
            />
            <div v-if="formData.photo" class="photo-preview">
              <img :src="formData.photo" alt="Aperçu" />
            </div>
          </div>

          <div class="form-actions">
            <button
              type="button"
              @click="fermerFormulaire()"
              :disabled="chargement"
              class="btn btn-cancel"
            >
              Annuler
            </button>
            <button type="submit" :disabled="chargement" class="btn btn-submit">
              {{ chargement ? ' Traitement...' : ' Valider' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<style scoped>
* {
  box-sizing: border-box;
}

.pharmacie {
  min-height: 100vh;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
}

.header {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  padding: 2rem;
  text-align: center;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
}

.header h1 {
  margin: 0;
  font-size: 2.5rem;
  font-weight: 700;
}

.container {
  max-width: 1200px;
  margin: 2rem auto;
  padding: 0 1rem;
}

/* Messages */
.message {
  padding: 1rem;
  border-radius: 8px;
  margin-bottom: 1.5rem;
  font-weight: 600;
  animation: slideIn 0.3s ease-out;
}

.message-success {
  background-color: #d4edda;
  color: #155724;
  border: 1px solid #c3e6cb;
}

.message-error {
  background-color: #f8d7da;
  color: #721c24;
  border: 1px solid #f5c6cb;
}

@keyframes slideIn {
  from {
    opacity: 0;
    transform: translateY(-10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* Barre de recherche */
.barre-actions {
  display: flex;
  gap: 1rem;
  margin-bottom: 2rem;
  flex-wrap: wrap;
}

.recherche {
  flex: 1;
  min-width: 200px;
  padding: 0.75rem 1rem;
  border: 2px solid #ddd;
  border-radius: 8px;
  font-size: 1rem;
  transition: all 0.3s ease;
}

.recherche:focus {
  outline: none;
  border-color: #667eea;
  box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
}

.recherche:disabled {
  background-color: #f5f5f5;
  cursor: not-allowed;
}

/* Boutons */
.btn {
  padding: 0.75rem 1.5rem;
  border: none;
  border-radius: 8px;
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s ease;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-ajouter {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
}

.btn-ajouter:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
}

/* État de chargement */
.chargement {
  text-align: center;
  padding: 3rem;
  color: white;
  font-size: 1.2rem;
  font-weight: 600;
}

.vide {
  text-align: center;
  padding: 3rem;
  background: white;
  border-radius: 8px;
  color: #666;
  font-size: 1.2rem;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

/* Liste des médicaments */
.liste-medicaments {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 1.5rem;
  margin-bottom: 2rem;
}

.medicament-card {
  background: white;
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  transition: all 0.3s ease;
  display: flex;
  flex-direction: column;
}

.medicament-card:hover {
  transform: translateY(-8px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
}

.med-photo {
  width: 100%;
  height: 200px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.med-photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.no-image {
  font-size: 4rem;
}

.med-info {
  padding: 1.5rem;
  flex-grow: 1;
}

.med-info h3 {
  margin: 0 0 0.5rem 0;
  color: #333;
  font-size: 1.3rem;
}

.med-info p {
  margin: 0.5rem 0;
  color: #666;
  font-size: 0.95rem;
}

.forme {
  font-style: italic;
  color: #888;
}

.stock {
  font-weight: 600;
  color: #667eea;
}

.prix {
  color: #27ae60;
  font-weight: 700;
  font-size: 1.1rem;
}

.med-actions {
  display: flex;
  gap: 0.5rem;
  padding: 1rem;
  background: #f8f9fa;
  flex-wrap: wrap;
}

.btn-action {
  flex: 1;
  min-width: 60px;
  padding: 0.6rem;
  font-size: 0.9rem;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.3s ease;
  font-weight: 600;
}

.btn-moins {
  background: #ffe0e0;
  color: #d32f2f;
}

.btn-moins:hover:not(:disabled) {
  background: #ffcccc;
}

.btn-plus {
  background: #e0f2f1;
  color: #00897b;
}

.btn-plus:hover:not(:disabled) {
  background: #ccede9;
}

.btn-modifier {
  background: #fff3e0;
  color: #f57c00;
}

.btn-modifier:hover:not(:disabled) {
  background: #ffe0b2;
}

.btn-supprimer {
  background: #ffebee;
  color: #c62828;
}

.btn-supprimer:hover:not(:disabled) {
  background: #ffcccc;
}

.btn-action:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Modal */
.modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 1rem;
}

.modal-content {
  background: white;
  border-radius: 12px;
  padding: 2rem;
  max-width: 600px;
  width: 100%;
  max-height: 90vh;
  overflow-y: auto;
  position: relative;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
}

.btn-close {
  position: absolute;
  top: 1rem;
  right: 1rem;
  background: none;
  border: none;
  font-size: 1.5rem;
  cursor: pointer;
  color: #999;
  padding: 0;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.btn-close:hover {
  color: #333;
}

.modal-content h2 {
  margin-top: 0;
  color: #333;
  margin-bottom: 1.5rem;
  padding-right: 2rem;
}

/* Formulaire */
.form {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.form-group {
  display: flex;
  flex-direction: column;
}

.form-group label {
  margin-bottom: 0.5rem;
  color: #333;
  font-weight: 600;
  font-size: 0.95rem;
}

.form-group input,
.form-group select {
  padding: 0.75rem;
  border: 2px solid #ddd;
  border-radius: 6px;
  font-size: 1rem;
  transition: all 0.3s ease;
  font-family: inherit;
}

.form-group input:focus,
.form-group select:focus {
  outline: none;
  border-color: #667eea;
  box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
}

.form-group input:disabled,
.form-group select:disabled {
  background-color: #f5f5f5;
  cursor: not-allowed;
}

.form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
}

.photo-preview {
  margin-top: 1rem;
  border-radius: 6px;
  overflow: hidden;
  max-width: 200px;
}

.photo-preview img {
  width: 100%;
  height: auto;
  border: 2px solid #ddd;
  border-radius: 6px;
}

.form-actions {
  display: flex;
  gap: 1rem;
  margin-top: 1rem;
}

.btn-cancel {
  background: #e0e0e0;
  color: #333;
  flex: 1;
}

.btn-cancel:hover:not(:disabled) {
  background: #d0d0d0;
}

.btn-submit {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  flex: 1;
}

.btn-submit:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
}

/* Responsive */
@media (max-width: 768px) {
  .header h1 {
    font-size: 1.8rem;
  }

  .barre-actions {
    flex-direction: column;
  }

  .recherche {
    width: 100%;
  }

  .btn-ajouter {
    width: 100%;
    justify-content: center;
  }

  .liste-medicaments {
    grid-template-columns: 1fr;
  }

  .form-row {
    grid-template-columns: 1fr;
  }

  .med-actions {
    flex-direction: column;
  }

  .btn-action {
    width: 100%;
  }

  .modal-content {
    max-width: 100%;
  }
}
</style>
