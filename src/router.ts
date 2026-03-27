import express from "express";
import {
    createRecord,
    deleteRecord,
    updateRecord
} from "./controllers/curdController";

import { getFamilyPeoples } from "./controllers/familyController";
import { importPeoples } from "./controllers/importPeopleController";
import { login, register } from "./controllers/loginController";
import { getBuildingIdsByNames, getFeaturesInExtent, getPeoplePosition, getPosition, getSymbols, getTownByName, getTownByPoint, getZhianPosition, getZhianStatus } from "./controllers/mapController";
import { getChildren, getHomePeoples, getParents, getPeopleFocusData, getPeopleRelative, getRelationPeople, getUserFocusPeople, searchPeople } from "./controllers/peopleController";
import { handleRequest } from "./utils/response";
import { getRelatedImages, upload, uploadFiles } from "./controllers/imageController";

const router = express.Router();


router.post("/upload", upload.single('file'), uploadFiles);

router.post("/login", login);
router.post("/register", register);

router.get('/symbols',handleRequest(getSymbols))

// 通用 CRUD
router.post("/:table", createRecord);          // 插入
router.put("/:table/:id", updateRecord);       // 更新
// router.delete("/image/:table/:id", deleteImage);    // 删除
router.delete("/:table/:id", deleteRecord);    // 删除

//获取人员特殊属性
router.get("/people/focus/:id", handleRequest(getPeopleFocusData));
router.get("/people/focus/all/:userId", handleRequest(getUserFocusPeople));
//查询家族树
router.get("/people/family/:pid", handleRequest(getFamilyPeoples));

//查询户成员
router.get("/people/home/:id", handleRequest(getHomePeoples));

//查询直系亲属
router.get("/people/relative/:id", handleRequest(getPeopleRelative));

router.get("/people/parents/:id", handleRequest(getParents));
router.get("/people/children/:id", handleRequest(getChildren));

router.get('/people/:table/:id', handleRequest(getRelationPeople))

router.post("/people/search", handleRequest(searchPeople));

router.post("/people/building/import", importPeoples);


router.post('/map/zhian_inspection', handleRequest(getZhianStatus))
router.get('/map/:layer/:minx/:miny/:maxx/:maxy', handleRequest(getFeaturesInExtent))
router.get('/map/position/people/:id', handleRequest(getPeoplePosition))
router.get('/map/position/:name', handleRequest(getPosition))
router.get('/map/position_zhian/:name', handleRequest(getZhianPosition))
router.get('/map/town_villages/:lng/:lat', handleRequest(getTownByPoint))
router.get('/map/town/:name', getTownByName)

router.post('/building/match', getBuildingIdsByNames)

router.get('/images/:related_table/:id', handleRequest(getRelatedImages))

export default router;

