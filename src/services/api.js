const API_URL = 'https://pharmacie-backend-7zmy.onrender.com/api/medicaments';
const CATEGORIES_URL =
  'https://pharmacie-backend-7zmy.onrender.com/api/categories';
export const pharmacieApi = {
  async getMedicaments(search = '') {
    try {
      let url = API_URL;

      if (search && search.trim() !== '') {
        url = `${API_URL}/search/findByNomContainingIgnoreCase?nom=${encodeURIComponent(
          search
        )}`;
      }

      const response = await fetch(url);

      if (!response.ok) {
        throw new Error('Erreur chargement médicaments');
      }

      const data = await response.json();
      return data._embedded ? data._embedded.medicaments : [];
    } catch (error) {
      console.error('Erreur:', error);
      return [];
    }
  },

  // ➕ Ajouter un médicament
  async ajouterMedicament(medicament) {
    try {
      const payload = {
        nom: medicament.denomination,
        quantiteParUnite: medicament.formepharmaceutique,
        unitesEnStock: medicament.qte,
        imageURL:
          medicament.photo ||
          'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=400',
        prixUnitaire: medicament.prixUnitaire || 0,
        unitesCommandees: 0,
        niveauDeReappro: medicament.niveauDeReappro || 10,
        indisponible: false,
        categorie: `${CATEGORIES_URL}/${medicament.categorieCode}`,
      };

      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(error || "Erreur lors de l'ajout");
      }

      return await response.json();
    } catch (error) {
      throw new Error('Erreur: ' + error.message);
    }
  },

  // Modifier un médicament
  async modifierMedicament(medicament) {
    try {
      const payload = {
        nom: medicament.denomination,
        quantiteParUnite: medicament.formepharmaceutique,
        unitesEnStock: medicament.qte,
        imageURL: medicament.photo,
        prixUnitaire: medicament.prixUnitaire,
        unitesCommandees: medicament.unitesCommandees || 0,
        niveauDeReappro: medicament.niveauDeReappro || 10,
        indisponible: medicament.indisponible || false,
      };

      const response = await fetch(`${API_URL}/${medicament.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(error || 'Erreur lors de la modification');
      }

      return await response.json();
    } catch (error) {
      throw new Error('Erreur: ' + error.message);
    }
  },

  // Supprimer un médicament (DELETE sur /api/medicaments/{id})
  async supprimerMedicament(id) {
    try {
      const response = await fetch(`${API_URL}/${id}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const error = await response.text();
        if (error.includes('FK') || error.includes('FOREIGN KEY')) {
          throw new Error(
            "Impossible de supprimer: ce médicament est lié à des commandes. Supprimez d'abord les commandes associées."
          );
        }
        throw new Error(error || 'Erreur lors de la suppression');
      }

      return response.status === 204
        ? { success: true }
        : await response.json();
    } catch (error) {
      throw new Error('Erreur suppression: ' + error.message);
    }
  },

  // Ajouter 1 unité au stock
  async ajouterQuantite(id, stock) {
    try {
      const newStock = stock + 1;
      const response = await fetch(`${API_URL}/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          unitesEnStock: newStock,
        }),
      });

      if (!response.ok) {
        throw new Error('Erreur augmentation stock');
      }

      return await response.json();
    } catch (error) {
      throw new Error('Erreur: ' + error.message);
    }
  },

  //  Retirer 1 unité au stock
  async retirerQuantite(id, stock) {
    try {
      const newStock = stock - 1;
      const response = await fetch(`${API_URL}/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          unitesEnStock: newStock,
        }),
      });

      if (!response.ok) {
        throw new Error('Erreur diminution stock');
      }

      return await response.json();
    } catch (error) {
      throw new Error('Erreur: ' + error.message);
    }
  },
};
