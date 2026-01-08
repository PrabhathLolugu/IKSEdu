/*
==============================================
* MODULE LOADER - Class-specific module management
* Loads course modules from class-specific JSON files
==============================================
*/

class ModuleLoader {
  /**
   * Load modules for a specific class
   * @param {string} classNumber - Class number (3, 4, 7, 8, 9, 10)
   * @returns {Promise<Object>} Object with course IDs as keys and module arrays as values
   */
  static async loadClassModules(classNumber) {
    try {
      const response = await fetch(`data/class${classNumber}.json`);
      if (!response.ok) {
        throw new Error(`Failed to load class ${classNumber} modules: ${response.statusText}`);
      }
      const classData = await response.json();
      
      // Store in localStorage for offline access
      localStorage.setItem(`ikseduModules_class${classNumber}`, JSON.stringify(classData.modules));
      localStorage.setItem('ikseduCurrentClass', classNumber);
      
      return classData.modules || {};
    } catch (error) {
      console.error(`Error loading modules for class ${classNumber}:`, error);
      
      // Fallback: try to load from localStorage
      const cached = localStorage.getItem(`ikseduModules_class${classNumber}`);
      if (cached) {
        console.log(`Using cached modules for class ${classNumber}`);
        return JSON.parse(cached);
      }
      
      // Return empty object if nothing is available
      return {};
    }
  }

  /**
   * Get modules for current user's class
   * @param {Object} user - User object with class property
   * @returns {Promise<Object>} Modules object
   */
  static async getModulesForUser(user) {
    const classNumber = user?.class || '7';
    return await this.loadClassModules(classNumber);
  }

  /**
   * Get modules for a specific course and class
   * @param {string} courseId - Course ID
   * @param {string} classNumber - Class number
   * @returns {Promise<Array>} Array of modules for the course
   */
  static async getCourseModules(courseId, classNumber) {
    const modules = await this.loadClassModules(classNumber);
    return modules[courseId] || [];
  }

  /**
   * Initialize modules for a class (loads and stores in localStorage)
   * @param {string} classNumber - Class number
   * @returns {Promise<Object>} Modules object
   */
  static async initializeClassModules(classNumber) {
    const modules = await this.loadClassModules(classNumber);
    
    // Store in class-specific location only
    // Don't overwrite legacy storage to avoid conflicts between classes
    localStorage.setItem(`ikseduModules_class${classNumber}`, JSON.stringify(modules));
    localStorage.setItem('ikseduCurrentClass', classNumber);
    
    return modules;
  }

  /**
   * Get modules from localStorage (for quick access without async)
   * @param {string} classNumber - Class number
   * @returns {Object} Modules object from cache
   */
  static getCachedModules(classNumber) {
    const cached = localStorage.getItem(`ikseduModules_class${classNumber}`);
    if (cached) {
      return JSON.parse(cached);
    }
    
    // Don't fallback to legacy storage - it might contain modules from a different class
    // Return empty object to force reload from JSON file
    return {};
  }
}

// Make available globally
if (typeof window !== 'undefined') {
  window.ModuleLoader = ModuleLoader;
}

